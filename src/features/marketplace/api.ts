"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiRequest } from "@/lib/api";

type Person = {
  _id?: string;
  firstName?: string;
  lastName?: string;
  fullName?: string;
  businessName?: string;
  userId?: { email?: string } | string;
};

export type AdminRequest = {
  _id: string;
  status: "pending" | "accepted" | "rejected";
  projectTitle?: string;
  projectValue?: number;
  deadline?: string;
  note?: string;
  createdAt?: string;
  bookkeeperId?: Person;
  businessId?: Person;
};

export type AdminMeeting = {
  _id: string;
  date: string;
  time: string;
  meetingLink: string;
  meetingNote?: string;
  status: "pending" | "scheduled" | "completed" | "cancelled";
  requestId?:
    | {
        _id?: string;
        projectTitle?: string;
        projectValue?: number;
        note?: string;
      }
    | string;
  bookkeeperId?: Person;
  businessId?: Person;
};

export type AdminEngagement = {
  _id: string;
  status: string;
  paymentStatus: string;
  projectTitle?: string;
  projectDetails: string;
  projectValueCents?: number;
  platformFeeCents?: number;
  deadline?: string;
  createdAt: string;
  businessId?: { firstName?: string; lastName?: string } | string;
  bookkeeperId?: { firstName?: string; lastName?: string } | string;
  milestones?: {
    _id: string;
    title: string;
    status: string;
    dueDate?: string;
  }[];
};

export const PAGE_SIZE = 10;

export const personName = (p?: Person | string) =>
  typeof p === "object" && p
    ? p.businessName ||
      p.fullName ||
      [p.firstName, p.lastName].filter(Boolean).join(" ") ||
      "Unknown"
    : "Unknown";

export function useAdminRequests(status: string | undefined, page: number) {
  return useQuery({
    queryKey: ["admin", "requests", status, page],
    queryFn: () =>
      apiRequest<AdminRequest[]>("/request", {
        query: {
          status,
          page,
          limit: PAGE_SIZE,
          sortBy: "createdAt",
          sortOrder: "desc",
        },
      }),
    placeholderData: keepPreviousData,
  });
}

export function useAdminMeetings(status: string | undefined, page: number) {
  return useQuery({
    queryKey: ["admin", "meetings", status, page],
    queryFn: () =>
      apiRequest<AdminMeeting[]>("/meeting-schedule", {
        query: {
          status,
          page,
          limit: PAGE_SIZE,
          sortBy: "createdAt",
          sortOrder: "desc",
        },
      }),
    placeholderData: keepPreviousData,
  });
}

export function useAdminMeeting(id: string | null) {
  return useQuery({
    queryKey: ["admin", "meeting", id],
    queryFn: async () =>
      (await apiRequest<AdminMeeting>(`/meeting-schedule/${id}`)).data,
    enabled: !!id,
  });
}

export function useAdminEngagements() {
  return useQuery({
    queryKey: ["admin", "engagements"],
    queryFn: async () =>
      (await apiRequest<AdminEngagement[]>("/engagement")).data,
  });
}

export function useScheduleMeeting() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      requestId,
      ...body
    }: {
      requestId: string;
      date: string;
      time: string;
      meetingLink: string;
      meetingNote?: string;
    }) =>
      apiRequest(`/meeting-schedule/${requestId}`, { method: "POST", body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin"] }),
  });
}

export function useMeetingStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: "completed" | "cancelled";
    }) =>
      apiRequest(`/meeting-schedule/${id}/status`, {
        method: "PATCH",
        body: { status },
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin"] }),
  });
}

export type ContractInput = {
  meetingId: string;
  projectTitle: string;
  projectDetails: string;
  contractText: string;
  projectValue: number;
  deadline?: string;
  scopeSummary?: { title: string }[];
  businessAgreed: true;
  bookkeeperAgreed: true;
};

export function useCreateContract() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ContractInput) =>
      apiRequest<AdminEngagement>("/engagement", {
        method: "POST",
        body: input,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin"] }),
  });
}

export function useCompleteEngagement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/engagement/${id}/complete`, { method: "PATCH" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin"] }),
  });
}
