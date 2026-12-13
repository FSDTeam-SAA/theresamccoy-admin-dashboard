"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api";

export const SESSION_STATUSES = [
  "open",
  "booked",
  "completed",
  "cancelled",
] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

export type MentoringSession = {
  _id: string;
  mentorName: string;
  startsAt: string;
  durationMinutes: number;
  topic?: string;
  meetingLink?: string;
  status: SessionStatus;
  bookedBy?: {
    _id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
  } | null;
  bookedAt?: string;
  notes?: string;
};

export type SessionFields = {
  mentorName?: string;
  /** ISO string. */
  startsAt?: string;
  durationMinutes?: number;
  topic?: string;
  /** Empty string removes the link when editing. */
  meetingLink?: string;
};

const KEY = ["admin", "mentoring"] as const;

export function useSessions(status?: string) {
  return useQuery({
    queryKey: [...KEY, status ?? "all"],
    queryFn: async () =>
      (
        await apiRequest<MentoringSession[]>("/mentoring/admin", {
          query: { status },
        })
      ).data,
  });
}

export function useSessionActions() {
  const qc = useQueryClient();
  const done = { onSuccess: () => qc.invalidateQueries({ queryKey: KEY }) };
  return {
    create: useMutation({
      mutationFn: (body: SessionFields) =>
        apiRequest("/mentoring/admin", { method: "POST", body }),
      ...done,
    }),
    update: useMutation({
      mutationFn: ({ id, body }: { id: string; body: SessionFields }) =>
        apiRequest(`/mentoring/admin/${id}`, { method: "PATCH", body }),
      ...done,
    }),
    remove: useMutation({
      mutationFn: (id: string) =>
        apiRequest(`/mentoring/admin/${id}`, { method: "DELETE" }),
      ...done,
    }),
    cancel: useMutation({
      mutationFn: ({ id, notes }: { id: string; notes?: string }) =>
        apiRequest(`/mentoring/admin/${id}/cancel`, {
          method: "POST",
          body: { notes },
        }),
      ...done,
    }),
    complete: useMutation({
      mutationFn: ({ id, notes }: { id: string; notes?: string }) =>
        apiRequest(`/mentoring/admin/${id}/complete`, {
          method: "POST",
          body: { notes },
        }),
      ...done,
    }),
  };
}
