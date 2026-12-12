"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api";
import { toPayload, type FormDraft, type FormSummary } from "./types";

export function useForms() {
  return useQuery({
    queryKey: ["admin", "forms"],
    queryFn: async () =>
      (await apiRequest<FormSummary[]>("/admin/application-forms")).data,
  });
}

export function useForm(id: string | undefined) {
  return useQuery({
    queryKey: ["admin", "form", id],
    queryFn: async () =>
      (
        await apiRequest<Record<string, unknown>>(
          `/admin/application-forms/${id}`,
        )
      ).data,
    enabled: !!id,
  });
}

export function useSaveForm(id?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (draft: FormDraft) =>
      (
        await apiRequest<FormSummary>(
          id ? `/admin/application-forms/${id}` : "/admin/application-forms",
          { method: id ? "PATCH" : "POST", body: toPayload(draft) },
        )
      ).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin"] }),
  });
}

export function usePublishForm() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/admin/application-forms/${id}/publish`, { method: "PATCH" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin"] }),
  });
}

export function useDeleteForm() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/admin/application-forms/${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin"] }),
  });
}
