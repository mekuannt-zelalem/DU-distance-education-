import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { NewStudentInput } from "../services/schemas";
import { createStudent, listStudents } from "../services/students";

const STUDENTS_KEY = ["students"] as const;

export function useStudents() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: STUDENTS_KEY,
    queryFn: listStudents
  });

  const create = useMutation({
    mutationFn: (input: NewStudentInput) => createStudent(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: STUDENTS_KEY })
  });

  return {
    students: query.data ?? [],
    isLoading: query.isLoading,
    refetch: query.refetch,
    addStudent: create.mutateAsync,
    isAdding: create.isPending
  };
}
