"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { personName, useAdminEngagements, useCompleteEngagement } from "./api";
import { Pill, StatusTabs, Table, muted, td } from "./ui";

const TABS = [
  "all",
  "contacted",
  "bookkeeper_signed",
  "awaiting_payment",
  "active",
  "completed",
  "cancelled",
] as const;
const money = (cents?: number) =>
  typeof cents === "number"
    ? `$${(cents / 100).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`
    : "—";

/** Every contract and project, with progress at a glance. */
export default function EngagementList() {
  const { data, isLoading, error } = useAdminEngagements();
  const complete = useCompleteEngagement();
  const [tab, setTab] = useState<string>("all");
  const rows = (data ?? []).filter((e) => tab === "all" || e.status === tab);

  const onComplete = async (id: string) => {
    try {
      await complete.mutateAsync(id);
      toast.success("Project marked as completed");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <StatusTabs tabs={TABS} value={tab} onChange={setTab} />
        <Button asChild variant="outline" size="sm">
          <Link href="/meetings">New contract from an interview</Link>
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {errorMessage(error, "We couldn't load engagements.")}
        </p>
      ) : (
        <Table
          heads={[
            "Project",
            "Business",
            "Bookkeeper",
            "Value",
            "Platform fee",
            "Created",
            "Milestones",
            "Status",
            "Action",
          ]}
          colSpan={9}
          loading={isLoading}
          empty={!isLoading && rows.length === 0}
        >
          {rows.map((e) => {
            const done = (e.milestones ?? []).filter(
              (m) => m.status === "done",
            ).length;
            return (
              <tr
                key={e._id}
                className="border-t border-[#EDF0EF] hover:bg-[#FAFCFB]"
              >
                <td className={td}>
                  <Link href={`/engagements/${e._id}`} className="underline">
                    {e.projectTitle ?? "Untitled"}
                  </Link>
                </td>
                <td className={td}>{personName(e.businessId)}</td>
                <td className={td}>{personName(e.bookkeeperId)}</td>
                <td className={muted}>{money(e.projectValueCents)}</td>
                <td className={muted}>{money(e.platformFeeCents)}</td>
                <td className={muted}>{formatDate(e.createdAt)}</td>
                <td className={muted}>
                  {e.milestones?.length
                    ? `${done}/${e.milestones.length}`
                    : "—"}
                </td>
                <td className="px-4 py-3.5">
                  <Pill value={e.status} />
                </td>
                <td className="px-4 py-3.5">
                  {e.status === "active" && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={complete.isPending}
                      onClick={() => void onComplete(e._id)}
                      className="cursor-pointer"
                    >
                      Mark completed
                    </Button>
                  )}
                </td>
              </tr>
            );
          })}
        </Table>
      )}
    </section>
  );
}
