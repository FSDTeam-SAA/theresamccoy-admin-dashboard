"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye, Search } from "lucide-react";
import Pagenation from "@/components/pagenation/Pagenation";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PAGE_SIZE, useSubmissions } from "./api";
import { Badge } from "./AssessmentInsights";

const STATUS_STYLE: Record<string, string> = {
  submitted: "border-amber-300 bg-amber-50 text-amber-700",
  reviewed: "border-sky-300 bg-sky-50 text-sky-700",
  approved: "border-green-300 bg-green-50 text-green-700",
  rejected: "border-red-300 bg-red-50 text-red-600",
  draft: "border-slate-300 bg-slate-50 text-slate-600",
};
const FILTERS = [
  "all",
  "submitted",
  "reviewed",
  "approved",
  "rejected",
  "draft",
] as const;

export const SubmissionBadge = ({ status }: { status: string }) => (
  <span
    className={cn(
      "rounded-full border px-2 py-1 text-[11px] capitalize",
      STATUS_STYLE[status],
    )}
  >
    {status}
  </span>
);

/** Assessment submissions (`GET /admin/application-submissions`). */
export default function SubmissionList() {
  const [status, setStatus] = useState<string>("submitted");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const searchTerm = useDebouncedValue(search.trim(), 350);
  const { data, isLoading, error } = useSubmissions({
    status: status === "all" ? undefined : status,
    searchTerm: searchTerm || undefined,
    page,
  });
  const rows = data?.data ?? [];
  const total = data?.meta?.total ?? rows.length;

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search
            className="absolute top-3 left-3 size-4 text-[#718589]"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            aria-label="Search submissions"
            placeholder="Search by candidate name"
            className="h-11 border-[#CDDCDA] pl-9"
          />
        </div>
        <Select
          value={status}
          onValueChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
        >
          <SelectTrigger
            aria-label="Filter by status"
            className="h-11! w-full cursor-pointer border-[#CDDCDA] text-[#003B3B] sm:w-[180px]"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FILTERS.map((f) => (
              <SelectItem
                key={f}
                value={f}
                className="cursor-pointer capitalize"
              >
                {f === "all" ? "All statuses" : f}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {errorMessage(error, "We couldn't load submissions.")}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[#E3EAE7] bg-white">
          <table className="w-full min-w-[800px] text-left text-[13px]">
            <thead className="bg-[#E8EEEE] text-xs text-[#354440]">
              <tr>
                {[
                  "Candidate",
                  "Assessment",
                  "Submitted",
                  "AI Score",
                  "Status",
                  "Action",
                ].map((h) => (
                  <th key={h} className="px-4 py-3.5 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const name =
                  r.candidateName ||
                  [r.userId?.firstName, r.userId?.lastName]
                    .filter(Boolean)
                    .join(" ") ||
                  "Unknown";
                return (
                  <tr
                    key={r._id}
                    className="border-t border-[#EDF0EF] hover:bg-[#FAFCFB]"
                  >
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <Avatar className="size-9">
                          <AvatarFallback className="bg-[#E8EEEE] text-xs text-[#245858]">
                            {name
                              .split(" ")
                              .map((n) => n[0])
                              .slice(0, 2)
                              .join("")}
                          </AvatarFallback>
                        </Avatar>
                        <div className="text-[#153237]">
                          {name}
                          <p className="text-[11px] text-[#718589]">
                            {r.userId?.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-[#718589]">
                      {r.formId?.title ?? "—"}
                    </td>
                    <td className="px-4 py-3.5 text-[#718589]">
                      {formatDate(r.submittedAt ?? undefined)}
                    </td>
                    <td className="px-4 py-3.5 text-[#153237]">
                      {typeof r.score === "number" && r.status !== "draft"
                        ? Math.round(r.score)
                        : "—"}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <SubmissionBadge status={r.status} />
                        {r.integrityFlagged && (
                          <Badge tone="bad">Flagged</Badge>
                        )}
                        {r.scoringStatus === "pending" &&
                          r.status !== "draft" && (
                            <Badge tone="warn">Pending score</Badge>
                          )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <Link
                        href={`/applications/${r._id}`}
                        aria-label={`Review ${name}'s submission`}
                        className="flex size-9 cursor-pointer items-center justify-center rounded-md border border-[#C8DCD6] bg-[#EDF5F2] text-[#00504D] hover:bg-[#DDEAE6]"
                      >
                        <Eye className="size-4" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
              {!isLoading && rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-12 text-center text-[#718589]">
                    No submissions found.
                  </td>
                </tr>
              )}
              {isLoading && (
                <tr>
                  <td colSpan={6} className="p-12 text-center text-[#718589]">
                    Loading…
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      <Pagenation
        currentPage={page}
        totalItems={total}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />
    </section>
  );
}
