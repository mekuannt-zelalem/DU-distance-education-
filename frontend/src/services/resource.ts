import { api } from "./api";

/** Flip VITE_USE_REMOTE_API=true to read/write through the Django REST API. */
export const USE_REMOTE_API = import.meta.env.VITE_USE_REMOTE_API === "true";

/** Small delay so the demo layer exercises real loading states. */
export const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

export type Entity = { id: string };

export type ResourceOptions<T extends Entity> = {
  /** Normalize a raw API object into the UI entity shape. */
  fromApi?: (raw: unknown) => T;
  /** Translate a UI entity/patch into the API payload before writing. */
  toApi?: (input: Record<string, unknown>, method: "create" | "update") => unknown | Promise<unknown>;
};

export type Resource<T extends Entity> = {
  /** React Query cache key and fallback identifier. */
  key: string;
  list: () => Promise<T[]>;
  create: (input: T) => Promise<T>;
  update: (id: string, patch: Partial<T>) => Promise<T>;
  remove: (id: string) => Promise<void>;
};

/**
 * Builds a CRUD resource that talks to the REST API when remote mode is on and
 * otherwise keeps an in-memory store seeded with prototype data. Every module
 * shares this shape so the React Query hooks stay identical.
 */
export function createResource<T extends Entity>(
  key: string,
  endpoint: string,
  seed: T[],
  options?: ResourceOptions<T>
): Resource<T> {
  let store: T[] = [...seed];
  const fromApi = options?.fromApi;
  const toApi = options?.toApi;

  const unwrap = (raw: unknown): T => (fromApi ? fromApi(raw) : (raw as T));

  return {
    key,

    async list() {
      if (USE_REMOTE_API) {
        const { data } = await api.get(endpoint);
        const rows: unknown[] = Array.isArray(data) ? data : (data?.results ?? []);
        return rows.map(unwrap);
      }
      await wait(160);
      return store;
    },

    async create(input: T) {
      if (USE_REMOTE_API) {
        const payload = toApi ? await toApi(input as unknown as Record<string, unknown>, "create") : input;
        const { data } = await api.post(endpoint, payload);
        return unwrap(data);
      }
      await wait(150);
      store = [input, ...store];
      return input;
    },

    async update(id: string, patch: Partial<T>) {
      if (USE_REMOTE_API) {
        const payload = toApi ? await toApi(patch as Record<string, unknown>, "update") : patch;
        const { data } = await api.patch(`${endpoint}${id}/`, payload);
        return unwrap(data);
      }
      await wait(120);
      const existing = store.find(item => item.id === id);
      if (!existing) throw new Error(`Record ${id} could not be found.`);
      const updated = { ...existing, ...patch };
      store = store.map(item => (item.id === id ? updated : item));
      return updated;
    },

    async remove(id: string) {
      if (USE_REMOTE_API) {
        await api.delete(`${endpoint}${id}/`);
        return;
      }
      await wait(120);
      store = store.filter(item => item.id !== id);
    }
  };
}
