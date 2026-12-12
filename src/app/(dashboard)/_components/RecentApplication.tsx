"use client";

import Link from "next/link";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useAdminOverview } from "@/features/overview/api";

const statusStyles: Record<string, string> = {
  submitted: "border-orange-300 bg-orange-50 text-orange-600",
  reviewed: "border-blue-300 bg-blue-50 text-blue-700",
  approved: "border-green-300 bg-[#efffeb] text-green-700",
  rejected: "border-red-300 bg-red-50 text-red-600",
};

const initials = (name = "?") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "?";

/** Latest assessment submissions awaiting or past review. */
export default function RecentApplication() {
  const { data, isLoading, error } = useAdminOverview();
  const rows = data?.recentApplications ?? [];
  return (
    <Card className="gap-4 rounded-md border-0 bg-white p-3 shadow-[0px_4px_6px_0px_#0000001A]">
      <h2 className="text-lg font-semibold text-[#171c1b]">
        Recent Assessment Submissions
      </h2>
      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {errorMessage(error, "We couldn't load recent submissions.")}
        </p>
      ) : isLoading ? (
        <p className="text-sm text-[#7e9094]">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-[#7e9094]">No submissions yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#e8eceb]">
          <table className="w-full min-w-[650px] border-collapse text-left text-xs">
            <thead className="border-b border-[#C8D9D6] bg-[#DDE9E6] text-[11px] font-semibold text-[#003B3B]">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Candidate
                </th>
                <th scope="col" className="px-4 py-3">
                  Position
                </th>
                <th scope="col" className="px-4 py-3">
                  Submitted
                </th>
                <th scope="col" className="px-4 py-3 text-center">
                  Score
                </th>
                <th scope="col" className="px-4 py-3 text-center">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Action
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r._id}
                  className="border-t border-[#edf0ef] hover:bg-[#fafcfb]"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2 text-[#153237]">
                      <Avatar className="size-8">
                        <AvatarFallback className="bg-[#e8eeee] text-[10px] text-[#003b3b]">
                          {initials(r.candidateName)}
                        </AvatarFallback>
                      </Avatar>
                      <span>{r.candidateName ?? "Unknown"}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#7a8c94]">
                    {r.positionName ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-[#7a8c94]">
                    {formatDate(r.submittedAt ?? undefined)}
                  </td>
                  <td className="px-4 py-3 text-center text-[#153237]">
                    {typeof r.score === "number" ? Math.round(r.score) : "—"}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={cn(
                        "inline-flex min-w-[82px] items-center justify-center rounded-full border px-2 py-0.5 text-[9px] leading-3 capitalize",
                        statusStyles[r.status] ?? "",
                      )}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/applications/${r._id}`}
                      className="text-xs font-semibold text-[#003b3b] underline"
                      aria-label={`Review ${r.candidateName ?? "submission"}`}
                    >
                      Review
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
