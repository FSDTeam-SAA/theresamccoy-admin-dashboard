"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import Pagenation from "@/components/pagenation/Pagenation";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/api";
import {
  PAGE_SIZE,
  personName,
  useAdminMeetings,
  useMeetingStatus,
  type AdminMeeting,
} from "./api";
import { Pill, StatusTabs, Table, muted, td } from "./ui";

const TABS = ["scheduled", "completed", "cancelled", "all"] as const;
const safe = (u: string) => (/^https?:\/\//i.test(u) ? u : null);

/** Interviews: mark them done, then create the contract from a completed one. */
export default function MeetingList() {
  const [tab, setTab] = useState<string>("scheduled");
  const [page, setPage] = useState(1);
  const { data, isLoading, error } = useAdminMeetings(
    tab === "all" ? undefined : tab,
    page,
  );
  const update = useMeetingStatus();
  const rows = data?.data ?? [];

  const set = async (m: AdminMeeting, status: "completed" | "cancelled") => {
    try {
      await update.mutateAsync({ id: m._id, status });
      toast.success(
        status === "completed"
          ? "Interview marked as completed"
          : "Interview cancelled",
      );
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <section className="space-y-5">
      <StatusTabs
        tabs={TABS}
        value={tab}
        onChange={(v) => {
          setTab(v);
          setPage(1);
        }}
      />
      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {errorMessage(error, "We couldn't load meetings.")}
        </p>
      ) : (
        <Table
          heads={[
            "Project",
            "Business",
            "Bookkeeper",
            "When",
            "Link",
            "Status",
            "Action",
          ]}
          colSpan={7}
          loading={isLoading}
          empty={!isLoading && rows.length === 0}
        >
          {rows.map((m) => {
            const link = safe(m.meetingLink);
            const project =
              typeof m.requestId === "object"
                ? m.requestId?.projectTitle
                : undefined;
            return (
              <tr
                key={m._id}
                className="border-t border-[#EDF0EF] hover:bg-[#FAFCFB]"
              >
                <td className={td}>{project ?? "—"}</td>
                <td className={td}>{personName(m.businessId)}</td>
                <td className={td}>{personName(m.bookkeeperId)}</td>
                <td className={muted}>
                  {m.date.slice(0, 10)} · {m.time}
                </td>
                <td className={muted}>
                  {link ? (
                    <a
                      href={link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline"
                    >
                      Open
                    </a>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-4 py-3.5">
                  <Pill value={m.status} />
                </td>
                <td className="px-4 py-3.5">
                  <div className="flex flex-wrap gap-2">
                    {m.status === "scheduled" && (
                      <>
                        <Button
                          size="sm"
                          disabled={update.isPending}
                          onClick={() => void set(m, "completed")}
                          className="cursor-pointer bg-[#003B3B] text-white hover:bg-[#00504D]"
                        >
                          Mark completed
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={update.isPending}
                          onClick={() => void set(m, "cancelled")}
                          className="cursor-pointer"
                        >
                          Cancel
                        </Button>
                      </>
                    )}
                    {m.status === "completed" && (
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/engagements/new?meetingId=${m._id}`}>
                          Create contract
                        </Link>
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </Table>
      )}
      <Pagenation
        currentPage={page}
        totalItems={data?.meta?.total ?? rows.length}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />
    </section>
  );
}
