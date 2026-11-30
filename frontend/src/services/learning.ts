import type { LearningMaterial, Lesson, MaterialType } from "../types";
import { api } from "./api";
import { USE_REMOTE_API, wait } from "./resource";

export const ALLOWED_MATERIAL_EXTENSIONS: Record<MaterialType, string[]> = {
  DOCUMENT: [".pdf", ".doc", ".docx", ".txt", ".md", ".zip", ".png", ".jpg", ".jpeg", ".webp"],
  SLIDES: [".ppt", ".pptx", ".pdf"],
  VIDEO: [".mp4", ".webm", ".mov", ".m4v"],
  AUDIO: [".mp3", ".wav", ".m4a"],
  LINK: []
};

export const MAX_MATERIAL_MB: Record<MaterialType, number> = {
  DOCUMENT: 25,
  SLIDES: 25,
  VIDEO: 250,
  AUDIO: 250,
  LINK: 0
};

export function validateMaterialUpload(
  materialType: MaterialType,
  file: File | null,
  externalUrl: string
): string | null {
  if (materialType === "LINK") {
    if (!externalUrl.trim()) return "Enter a valid URL for an external link material.";
    try {
      new URL(externalUrl.trim());
    } catch {
      return "External URL must be a valid http/https address.";
    }
    return null;
  }

  if (!file && !externalUrl.trim()) {
    return "Choose a file to upload or provide an external URL.";
  }

  if (file) {
    const ext = `.${file.name.split(".").pop()?.toLowerCase() ?? ""}`;
    const allowed = ALLOWED_MATERIAL_EXTENSIONS[materialType];
    if (!allowed.includes(ext)) {
      return `Unsupported file extension "${ext}". Allowed for ${materialType.toLowerCase()}: ${allowed.join(", ")}.`;
    }
    const maxMb = MAX_MATERIAL_MB[materialType];
    if (file.size <= 0) return "Selected file is empty.";
    if (file.size > maxMb * 1024 * 1024) {
      return `File size (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds the ${maxMb} MB limit.`;
    }
  }
  return null;
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function buildJitsiRoomName(courseCode: string, title: string): string {
  const slug = `${courseCode}-${title}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const suffix = Math.random().toString(36).slice(2, 8);
  return `du-dems-${slug || "session"}-${suffix}`;
}

export function buildJitsiJoinUrl(roomName: string, domain = "meet.jit.si"): string {
  const cleanDomain = domain.replace(/^https?:\/\//, "").replace(/\/+$/, "");
  return `https://${cleanDomain}/${roomName}`;
}

export type CreateUnitInput = {
  courseId: number | string;
  title: string;
  description?: string;
  order: number;
  durationMinutes: number;
};

export async function createCourseUnit(input: CreateUnitInput): Promise<Lesson> {
  if (USE_REMOTE_API) {
    const { data } = await api.post<{
      id: number;
      title: string;
      description: string;
      order: number;
      durationMinutes: number;
      isPublished: boolean;
    }>("/learning-units/", {
      course: Number(input.courseId),
      title: input.title,
      description: input.description ?? "",
      order: input.order,
      durationMinutes: input.durationMinutes,
      isPublished: true
    });
    return {
      id: String(data.id),
      unitId: data.id,
      title: data.title,
      description: data.description,
      order: data.order,
      duration: `${data.durationMinutes} min`,
      durationMinutes: data.durationMinutes,
      isPublished: data.isPublished,
      status: "In progress",
      completionPercent: 0,
      lastPositionSeconds: 0,
      materials: []
    };
  }

  await wait(140);
  return {
    id: `UNIT-${Date.now().toString(36)}`,
    title: input.title,
    description: input.description ?? "",
    order: input.order,
    duration: `${input.durationMinutes} min`,
    durationMinutes: input.durationMinutes,
    isPublished: true,
    status: "In progress",
    completionPercent: 0,
    lastPositionSeconds: 0,
    materials: []
  };
}

export type UploadMaterialInput = {
  unitId: string | number;
  title: string;
  materialType: MaterialType;
  file: File | null;
  externalUrl?: string;
  order?: number;
};

export async function uploadLearningMaterial(input: UploadMaterialInput): Promise<LearningMaterial> {
  if (USE_REMOTE_API) {
    const form = new FormData();
    form.append("unit", String(input.unitId));
    form.append("title", input.title);
    form.append("materialType", input.materialType);
    form.append("order", String(input.order ?? 1));
    if (input.file) form.append("file", input.file);
    if (input.externalUrl?.trim()) form.append("externalUrl", input.externalUrl.trim());

    const { data } = await api.post<LearningMaterial>("/learning-materials/", form, {
      headers: { "Content-Type": undefined }
    });
    return data;
  }

  await wait(160);
  const previewUrl = input.file ? URL.createObjectURL(input.file) : undefined;
  return {
    id: `MAT-${Date.now().toString(36)}`,
    unit: Number(input.unitId) || undefined,
    title: input.title,
    materialType: input.materialType,
    fileUrl: previewUrl,
    externalUrl: input.externalUrl?.trim() || undefined,
    originalFilename: input.file?.name,
    contentType: input.file?.type,
    fileSize: input.file?.size,
    order: input.order ?? 1
  };
}

export async function deleteLearningMaterial(materialId: string | number): Promise<void> {
  if (USE_REMOTE_API) {
    await api.delete(`/learning-materials/${materialId}/`);
    return;
  }
  await wait(80);
}

export type TrackProgressInput = {
  unitId: string | number;
  completionPercent: number;
  lastPositionSeconds?: number;
  status?: "LOCKED" | "IN_PROGRESS" | "COMPLETED";
};

export async function trackLessonProgress(input: TrackProgressInput): Promise<void> {
  if (USE_REMOTE_API) {
    await api.post("/learning-progress/track/", {
      unit: Number(input.unitId),
      completionPercent: Math.min(100, Math.max(0, Math.round(input.completionPercent))),
      lastPositionSeconds: Math.max(0, Math.round(input.lastPositionSeconds ?? 0)),
      ...(input.status ? { status: input.status } : {})
    });
    return;
  }
  await wait(80);
}

export async function startLiveClassSession(id: string): Promise<void> {
  if (USE_REMOTE_API) {
    await api.post(`/live-classes/${id}/start/`);
    return;
  }
  await wait(80);
}

export async function endLiveClassSession(id: string, recordingUrl?: string): Promise<void> {
  if (USE_REMOTE_API) {
    await api.post(`/live-classes/${id}/end/`, recordingUrl ? { recordingUrl } : {});
    return;
  }
  await wait(80);
}

/* ------------------------------ AI tutor ------------------------------ */

export type AiQuizQuestion = { question: string; answer: string };

async function requireRemote(): Promise<void> {
  if (!USE_REMOTE_API) throw new Error("The AI assistant requires the remote API.");
}

export async function aiSummarizeUnit(unitId: string | number): Promise<string> {
  await requireRemote();
  const { data } = await api.post<{ summary: string }>("/ai-tutor/summarize/", { unit: Number(unitId) });
  return data.summary;
}

export async function aiAskTutor(unitId: string | number, question: string): Promise<string> {
  await requireRemote();
  const { data } = await api.post<{ answer: string }>("/ai-tutor/ask/", { unit: Number(unitId), question });
  return data.answer;
}

export async function aiGenerateQuiz(unitId: string | number, count = 5): Promise<AiQuizQuestion[]> {
  await requireRemote();
  const { data } = await api.post<{ questions: AiQuizQuestion[] }>("/ai-tutor/quiz/", { unit: Number(unitId), count });
  return data.questions;
}
