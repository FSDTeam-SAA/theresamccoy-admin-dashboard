"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api";

export const MAX_TRACK_COURSES = 20;

export type Track = {
  _id: string;
  name: string;
  description?: string;
  photo?: string;
  courseIds: (string | { _id: string })[];
  capstoneFormId?: string | null;
  status: "draft" | "published";
};
export type TrackCompletion = {
  _id: string;
  completedAt: string;
  certificateID?: string;
  userId?: { firstName?: string; lastName?: string; email?: string } | null;
};
export type TrackFields = {
  name: string;
  description: string;
  courseIds: string[];
  /** null removes the capstone requirement. */
  capstoneFormId: string | null;
  status: "draft" | "published";
};

export const courseIdOf = (c: string | { _id: string }) =>
  typeof c === "string" ? c : c._id;

const KEY = ["admin", "tracks"] as const;

export function useTracks() {
  return useQuery({
    queryKey: [...KEY, "list"],
    queryFn: async () => (await apiRequest<Track[]>("/track/admin")).data,
  });
}

export function useTrackCompletions(id: string) {
  return useQuery({
    queryKey: [...KEY, "completions", id],
    queryFn: async () =>
      (await apiRequest<TrackCompletion[]>(`/track/admin/${id}/completions`))
        .data,
  });
}

/**
 * Fields go as JSON (multipart cannot express an empty course list or a null
 * capstone); a chosen photo is then attached with a multipart request.
 */
export function useSaveTrack(id?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      fields,
      photo,
    }: {
      fields: TrackFields;
      photo?: File | null;
    }) => {
      const saved = (
        await apiRequest<Track>(id ? `/track/admin/${id}` : "/track/admin", {
          method: id ? "PATCH" : "POST",
          body: fields,
        })
      ).data;
      const trackId = id ?? saved?._id;
      if (photo && trackId) {
        const form = new FormData();
        form.append("photo", photo);
        await apiRequest(`/track/admin/${trackId}`, {
          method: "PATCH",
          body: form,
          timeoutMs: 60_000,
        });
      }
      return saved;
    },
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useDeleteTrack() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/track/admin/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}
