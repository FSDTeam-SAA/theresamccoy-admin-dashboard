"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiRequest } from "@/lib/api";

export const PAGE_SIZE = 10;

export type Payment = {
  _id: string;
  amount: number;
  paymentType?: string;
  status: string;
  createdAt: string;
  stripePaymentIntentId?: string;
  user?: { firstName?: string; lastName?: string; email?: string } | null;
  subscribe?: { planName?: string } | null;
};
export type Plan = {
  _id: string;
  planName: string;
  price: number;
  features?: string[];
  /** Days a purchase stays active; 0 = one-off, never lapses. */
  durationDays?: number;
};
export type ActiveSubscriber = {
  _id: string;
  amount: number;
  createdAt: string;
  expiresAt?: string | null;
  user?: {
    firstName?: string;
    lastName?: string;
    email?: string;
    role?: string;
  } | null;
  subscribe?: {
    planName?: string;
    price?: number;
    durationDays?: number;
  } | null;
};
export type FeeRow = {
  engagementId: string;
  project: string;
  business: string;
  bookkeeper: string;
  status: string;
  paymentStatus: "unpaid" | "paid" | "refunded" | string;
  projectValue: number;
  platformFee: number;
  feePercent: number | null;
  signedAt: string | null;
  paidAt: string | null;
  refundedFee: number;
};
export type FeeFilters = {
  from?: string;
  to?: string;
  paymentStatus?: string;
};
export type Inquiry = {
  _id: string;
  fullName: string;
  email: string;
  phoneNumber?: string;
  message: string;
  createdAt: string;
};

export function usePayments(
  status: string | undefined,
  searchTerm: string,
  page: number,
) {
  return useQuery({
    queryKey: ["admin", "payments", status, searchTerm, page],
    queryFn: () =>
      apiRequest<Payment[]>("/payment", {
        query: {
          status,
          searchTerm: searchTerm || undefined,
          page,
          limit: PAGE_SIZE,
        },
      }),
    placeholderData: keepPreviousData,
  });
}

export function usePlans() {
  return useQuery({
    queryKey: ["admin", "plans"],
    queryFn: async () => (await apiRequest<Plan[]>("/subscribe")).data,
  });
}

export function useSavePlan(id?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      planName: string;
      price: number;
      features: string[];
      durationDays: number;
    }) =>
      apiRequest(id ? `/subscribe/${id}` : "/subscribe", {
        method: id ? "PATCH" : "POST",
        body,
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["admin", "plans"] }),
  });
}

export function useDeletePlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/subscribe/${id}`, { method: "DELETE" }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["admin", "plans"] }),
  });
}

export function useInquiries(searchTerm: string, page: number) {
  return useQuery({
    queryKey: ["admin", "inquiries", searchTerm, page],
    queryFn: () =>
      apiRequest<Inquiry[]>("/contact", {
        query: {
          searchTerm: searchTerm || undefined,
          page,
          limit: PAGE_SIZE,
          sortBy: "createdAt",
          sortOrder: "desc",
        },
      }),
    placeholderData: keepPreviousData,
  });
}

export function useDeleteInquiry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/contact/${id}`, { method: "DELETE" }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["admin", "inquiries"] }),
  });
}

export function useActiveSubscribers() {
  return useQuery({
    queryKey: ["admin", "payments", "active"],
    queryFn: async () =>
      (await apiRequest<ActiveSubscriber[]>("/payment/active")).data,
  });
}

export function useFees(filters: FeeFilters) {
  return useQuery({
    queryKey: ["admin", "analytics", "fees", filters],
    placeholderData: keepPreviousData,
    queryFn: async () =>
      (
        await apiRequest<FeeRow[]>("/analytics/fees", {
          query: { ...filters },
        })
      ).data,
  });
}
