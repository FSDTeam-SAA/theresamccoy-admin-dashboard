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
