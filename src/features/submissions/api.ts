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
  description?: string;
  type: string;
  options?: QuestionOption[];
  /** Answer key (option value or label); admin-only. */
  correctOption?: string | null;
  points?: number;
  rubric?: { criterion: string; maxPoints: number }[];
  subQuestions?: {
    _id: string;
    label: string;
    question: string;
    type?: string;
    options?: QuestionOption[];
    correctOption?: string | null;
  }[];
  columns?: { key: string; label: string }[];
  rows?: { _id: string; label?: string }[];
};
export type FormShape = {
  _id: string;
  title: string;
  durationMinutes?: number;
  timed?: boolean;
  benchmarkScore?: number;
  sections: { _id: string; title: string; questions: FormQuestion[] }[];
};

export const INTEGRITY_EVENT_TYPES = [
  "tab_hidden",
  "window_blur",
  "copy",
  "paste",
  "context_menu",
  "fullscreen_exit",
  "devtools_open",
] as const;
export type IntegrityEventType = (typeof INTEGRITY_EVENT_TYPES)[number];
export type IntegrityEvent = { type: IntegrityEventType; at: string };

export type Benchmark = {
  /** Share of peer scores this score beats, 0–100; null without peers. */
  percentile: number | null;
  peers: number;
  benchmarkScore: number;
  meetsBenchmark: boolean;
};

/** AI verdict on one choice question, in the order the answers were sent. */
export type QuestionResult = {
  question: string;
  selected_option: string;
  correct_option: string;
  is_correct: boolean;
  skill_area?: string;
};

export type RubricResult = {
  /** The question's `_id`. */
  question_id: string;
  criteria: {
    criterion: string;
    awarded: number;
    max_points: number;
    rationale: string;
  }[];
  total_awarded: number;
  total_max: number;
  feedback: string;
};

export type CalculationResult = Record<string, unknown> & {
  scores?: Record<string, unknown>;
  skills_assessment_highlights?: unknown[];
  question_results?: QuestionResult[];
  rubric_results?: RubricResult[];
  summary?: Record<string, unknown> | string;
  /** Which AI steps failed ("choice", "rubric"). */
  ai_errors?: string[];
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
  attempt?: number;
  startedAt?: string | null;
  deadlineAt?: string | null;
  autoSubmitted?: boolean;
  integrityFlagged?: boolean;
  integrityEvents?: IntegrityEvent[];
  /** "pending" when the AI couldn't mark everything; the score is partial. */
  scoringStatus?: "scored" | "pending";
  userId?: {
    _id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
  } | null;
  formId?: {
    _id?: string;
    title?: string;
    durationMinutes?: number;
    timed?: boolean;
    benchmarkScore?: number;
  } | null;
};

export type SubmissionDetail = Omit<SubmissionRow, "formId"> & {
  formId?: FormShape | null;
  answers: Answer[];
  adminNote?: string;
  calculationResult?: CalculationResult | null;
  benchmark?: Benchmark | null;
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
