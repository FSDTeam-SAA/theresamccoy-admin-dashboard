"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { AI_REQUEST_TIMEOUT_MS, apiRequest } from "@/lib/api";

export type SubmissionStatus =
  "draft" | "submitted" | "reviewed" | "approved" | "rejected";

export type QuestionOption = { label: string; value: string };
export type FormQuestion = {
  _id: string;
  number: string;
  title: string;
  type: string;
  options?: QuestionOption[];
  subQuestions?: { _id: string; label: string; question: string }[];
  columns?: { key: string; label: string }[];
  rows?: { _id: string; label?: string }[];
};
export type FormShape = {
  _id: string;
  title: string;
  sections: { _id: string; title: string; questions: FormQuestion[] }[];
};

export type Answer = {
  questionId: string;
  value?: unknown;
  subAnswers?: { subQuestionId: string; value: unknown }[];
  tableAnswers?: {
    rowId: string;
    cells: { columnKey: string; value: unknown }[];
  }[];
};

export type SubmissionRow = {
  _id: string;
  candidateName?: string;
  positionName?: string;
  status: SubmissionStatus;
  score?: number;
  submittedAt?: string | null;
  createdAt?: string;
  userId?: {
    _id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
  } | null;
  formId?: { _id?: string; title?: string } | null;
};

export type SubmissionDetail = Omit<SubmissionRow, "formId"> & {
  formId?: FormShape | null;
  answers: Answer[];
  adminNote?: string;
  calculationResult?: Record<string, unknown> | null;
};

export const PAGE_SIZE = 10;

export function useSubmissions(params: {
  status?: string;
  searchTerm?: string;
  page: number;
}) {
  return useQuery({
    queryKey: ["admin", "submissions", params],
    queryFn: () =>
      apiRequest<SubmissionRow[]>("/admin/application-submissions", {
        query: {
          status: params.status,
          searchTerm: params.searchTerm,
          page: params.page,
          limit: PAGE_SIZE,
        },
      }),
    placeholderData: keepPreviousData,
  });
}

export function useSubmission(id: string) {
  return useQuery({
    queryKey: ["admin", "submission", id],
    queryFn: async () =>
      (
        await apiRequest<SubmissionDetail>(
          `/admin/application-submissions/${id}`,
        )
      ).data,
  });
}

export type ReviewInput = {
  status: "reviewed" | "approved" | "rejected";
  score?: number;
  adminNote?: string;
};

export function useReviewSubmission(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ReviewInput) =>
      apiRequest(`/admin/application-submissions/${id}/review`, {
        method: "PATCH",
        body: input,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin"] }),
  });
}

export function useEvaluateWithAi(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiRequest(`/admin/application-submissions/${id}/evaluate-ai`, {
        method: "POST",
        timeoutMs: AI_REQUEST_TIMEOUT_MS,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin"] }),
  });
}
