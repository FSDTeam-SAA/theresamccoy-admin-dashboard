import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { ReviewStatus } from "@/components/review/review-status";
import { apiRequest } from "@/lib/api";
import { useDebouncedValue } from "./use-debounced-value";

export const REVIEW_PAGE_SIZE = 10;

/** Paged, filterable list for an admin review queue (defaults to pending). */
export function useReviewList<T>(
  path: string,
  key: string,
  /** Extra filters sent with every request (e.g. `{ needsReview: "true" }`). */
  extraQuery: Record<string, string | number | undefined> = {},
) {
  const [status, setStatusState] = useState<ReviewStatus | undefined>(
    "pending",
  );
  const [search, setSearchState] = useState("");
  const [page, setPage] = useState(1);
  const searchTerm = useDebouncedValue(search.trim(), 350);

  const query = useQuery({
    queryKey: [key, status, searchTerm, page, extraQuery],
    queryFn: () =>
      apiRequest<T[]>(path, {
        query: {
          status,
          searchTerm: searchTerm || undefined,
          page,
          limit: REVIEW_PAGE_SIZE,
          ...extraQuery,
        },
      }),
    placeholderData: keepPreviousData,
  });

  return {
    query,
    rows: query.data?.data ?? [],
    total: query.data?.meta?.total ?? query.data?.data?.length ?? 0,
    status,
    setStatus: (next?: ReviewStatus) => {
      setStatusState(next);
      setPage(1);
    },
    search,
    setSearch: (next: string) => {
      setSearchState(next);
      setPage(1);
    },
    page,
    setPage,
  };
}
