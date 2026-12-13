"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api";

export type Quiz = {
  _id: string;
  question: string;
  options: string[];
  answer?: string;
};
export type LessonResource = { name: string; url: string };
export type Lesson = {
  _id: string;
  name: string;
  description?: string;
  durationMinutes?: number;
  video?: string;
  resource?: string;
  thumbnail?: string;
  /** Markdown lesson text. */
  body?: string;
  /** Pasted YouTube or Vimeo link. */
  videoUrl?: string;
  videoEmbedUrl?: string;
  resources?: LessonResource[];
  quizzes: Quiz[];
  assignmentTitle?: string;
  assignmentInstructions?: string;
  assignmentDueDate?: string;
};
export type Module = { _id: string; name: string; lessons: Lesson[] };
export type Course = {
  _id: string;
  name: string;
  description?: string;
  price: number;
  level: string;
  status: "draft" | "published";
  instructor?: string;
  photo?: string;
  /** Months a certificate stays valid; 0 = never expires. */
  validityMonths?: number;
  modules: Module[];
};

export type Enrollment = {
  _id: string;
  createdAt: string;
  userId?: { firstName?: string; lastName?: string; email?: string } | null;
  courseId?: { name?: string } | null;
};
export type AssignmentRow = {
  _id: string;
  file: string;
  status: "submitted" | "reviewed";
  score?: number;
  feedback?: string;
  updatedAt?: string;
  userId?: { firstName?: string; lastName?: string; email?: string } | null;
  courseId?: { name?: string } | null;
  lessonId: string;
};

const KEY = ["admin", "courses"] as const;
const refresh = (qc: ReturnType<typeof useQueryClient>) =>
  qc.invalidateQueries({ queryKey: KEY });

export function useCourses() {
  return useQuery({
    queryKey: [...KEY, "list"],
    queryFn: async () =>
      (await apiRequest<Course[]>("/course", { query: { limit: 100 } })).data,
  });
}

export function useCourse(id: string) {
  return useQuery({
    queryKey: [...KEY, "one", id],
    queryFn: async () => (await apiRequest<Course>(`/course/${id}`)).data,
  });
}

function toForm(
  fields: Record<string, string | number | undefined>,
  files: Record<string, File | null | undefined> = {},
  /** Keys sent even when empty, so the server can clear them. */
  keepEmpty: readonly string[] = [],
) {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields))
    if (v !== undefined && (v !== "" || keepEmpty.includes(k)))
      form.append(k, String(v));
  for (const [k, f] of Object.entries(files)) if (f) form.append(k, f);
  return form;
}

export type CourseFields = {
  name: string;
  description?: string;
  price: number;
  level: string;
  status: string;
  instructor?: string;
  validityMonths: number;
};

export function useSaveCourse(id?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      fields,
      photo,
    }: {
      fields: CourseFields;
      photo?: File | null;
    }) =>
      (
        await apiRequest<Course>(id ? `/course/${id}` : "/course", {
          method: id ? "PATCH" : "POST",
          body: toForm({ ...fields }, { photo }),
        })
      ).data,
    onSuccess: () => refresh(qc),
  });
}

export function useDeleteCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/course/${id}`, { method: "DELETE" }),
    onSuccess: () => refresh(qc),
  });
}

export function useModuleActions(courseId: string) {
  const qc = useQueryClient();
  const done = { onSuccess: () => refresh(qc) };
  return {
    add: useMutation({
      mutationFn: (name: string) =>
        apiRequest(`/course/${courseId}/module`, {
          method: "POST",
          body: { name },
        }),
      ...done,
    }),
    rename: useMutation({
      mutationFn: ({ id, name }: { id: string; name: string }) =>
        apiRequest(`/course/${courseId}/module/${id}`, {
          method: "PATCH",
          body: { name },
        }),
      ...done,
    }),
    remove: useMutation({
      mutationFn: (id: string) =>
        apiRequest(`/course/${courseId}/module/${id}`, { method: "DELETE" }),
      ...done,
    }),
  };
}

export type LessonFields = {
  name: string;
  description?: string;
  durationMinutes?: number;
  assignmentTitle?: string;
  assignmentInstructions?: string;
  assignmentDueDate?: string;
  body: string;
  /** Empty string removes the link. */
  videoUrl: string;
  /** JSON string: [{ name, url }]. */
  resources: string;
};
const LESSON_KEEP_EMPTY = ["body", "videoUrl", "resources"] as const;

export type LessonFiles = {
  video?: File | null;
  resource?: File | null;
  thumbnail?: File | null;
};

export function useLessonActions(courseId: string) {
  const qc = useQueryClient();
  const done = { onSuccess: () => refresh(qc) };
  return {
    add: useMutation({
      mutationFn: ({
        moduleId,
        fields,
        files,
      }: {
        moduleId: string;
        fields: LessonFields;
        files: LessonFiles;
      }) =>
        apiRequest(`/course/${courseId}/module/${moduleId}/lesson`, {
          method: "POST",
          body: toForm({ ...fields }, { ...files }, LESSON_KEEP_EMPTY),
          timeoutMs: 120_000,
        }),
      ...done,
    }),
    update: useMutation({
      mutationFn: ({
        lessonId,
        fields,
        files,
      }: {
        lessonId: string;
        fields: LessonFields;
        files: LessonFiles;
      }) =>
        apiRequest(`/course/${courseId}/lesson/${lessonId}`, {
          method: "PATCH",
          body: toForm({ ...fields }, { ...files }, LESSON_KEEP_EMPTY),
          timeoutMs: 120_000,
        }),
      ...done,
    }),
    remove: useMutation({
      mutationFn: ({
        moduleId,
        lessonId,
      }: {
        moduleId: string;
        lessonId: string;
      }) =>
        apiRequest(
          `/course/${courseId}/module/${moduleId}/lesson/${lessonId}`,
          { method: "DELETE" },
        ),
      ...done,
    }),
    addQuiz: useMutation({
      mutationFn: ({
        lessonId,
        question,
        options,
        answer,
      }: {
        lessonId: string;
        question: string;
        options: string[];
        answer: string;
      }) =>
        apiRequest(`/course/${courseId}/lesson/${lessonId}/quiz`, {
          method: "POST",
          body: { question, options, answer },
        }),
      ...done,
    }),
  };
}

export function useEnrollments() {
  return useQuery({
    queryKey: [...KEY, "enrollments"],
    queryFn: async () =>
      (await apiRequest<Enrollment[]>("/course/enrollments/all")).data,
  });
}

export function useAssignments() {
  return useQuery({
    queryKey: [...KEY, "assignments"],
    queryFn: async () =>
      (await apiRequest<AssignmentRow[]>("/course/admin/assignments")).data,
  });
}

export function useReviewAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      score,
      feedback,
    }: {
      id: string;
      score: number;
      feedback?: string;
    }) =>
      apiRequest(`/course/admin/assignments/${id}/review`, {
        method: "PATCH",
        body: { score, feedback },
      }),
    onSuccess: () => refresh(qc),
  });
}
