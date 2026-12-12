"use client";

import { useState } from "react";
import { toast } from "sonner";
import Pagenation from "@/components/pagenation/Pagenation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import {
  PAGE_SIZE,
  personName,
  useAdminRequests,
  useScheduleMeeting,
  type AdminRequest,
} from "./api";
import { Pill, StatusTabs, Table, muted, td } from "./ui";

const TABS = ["accepted", "pending", "rejected", "all"] as const;

function ScheduleDialog({
  request,
  onClose,
}: {
  request: AdminRequest | null;
  onClose: () => void;
}) {
  const schedule = useScheduleMeeting();
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [link, setLink] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!request) return;
    setError(null);
    try {
      await schedule.mutateAsync({
        requestId: request._id,
        date,
        time: time.trim(),
        meetingLink: link.trim(),
        meetingNote: note.trim() || undefined,
      });
      toast.success("Interview scheduled; both people have been notified");
      onClose();
    } catch (e) {
      setError(errorMessage(e, "Could not schedule the interview."));
    }
  };

  return (
    <Dialog open={!!request} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="bg-white sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>Schedule interview</DialogTitle>
          <DialogDescription>
            {request
              ? `${personName(request.businessId)} with ${personName(request.bookkeeperId)}`
              : ""}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <label className="block text-xs">
            Date
            <Input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1 h-10"
            />
          </label>
          <label className="block text-xs">
            Time (e.g. 10:00 AM EST)
            <Input
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="mt-1 h-10"
            />
          </label>
          <label className="block text-xs">
            Meeting link
            <Input
              type="url"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://"
              className="mt-1 h-10"
            />
          </label>
          <label className="block text-xs">
            Note (optional)
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="mt-1 h-10"
            />
          </label>
          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          <Button
            disabled={
              !date ||
              !time.trim() ||
              !/^https?:\/\//i.test(link.trim()) ||
              schedule.isPending
            }
            onClick={() => void submit()}
            className="w-full cursor-pointer bg-[#003B3B] text-white hover:bg-[#00504D]"
          >
            {schedule.isPending ? "Scheduling…" : "Schedule and notify"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Interview requests from business owners; accepted ones get a meeting scheduled here. */
export default function RequestList() {
  const [tab, setTab] = useState<string>("accepted");
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState<AdminRequest | null>(null);
  const { data, isLoading, error } = useAdminRequests(
    tab === "all" ? undefined : tab,
    page,
  );
  const rows = data?.data ?? [];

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
          {errorMessage(error, "We couldn't load requests.")}
        </p>
      ) : (
        <Table
          heads={[
            "Business",
            "Bookkeeper",
            "Project",
            "Value",
            "Requested",
            "Status",
            "Action",
          ]}
          colSpan={7}
          loading={isLoading}
          empty={!isLoading && rows.length === 0}
        >
          {rows.map((r) => (
            <tr
              key={r._id}
              className="border-t border-[#EDF0EF] hover:bg-[#FAFCFB]"
            >
              <td className={td}>{personName(r.businessId)}</td>
              <td className={td}>{personName(r.bookkeeperId)}</td>
              <td className={muted}>{r.projectTitle ?? "—"}</td>
              <td className={muted}>
                {typeof r.projectValue === "number"
                  ? `$${r.projectValue.toLocaleString()}`
                  : "—"}
              </td>
              <td className={muted}>{formatDate(r.createdAt)}</td>
              <td className="px-4 py-3.5">
                <Pill value={r.status} />
              </td>
              <td className="px-4 py-3.5">
                {r.status === "accepted" ? (
                  <Button
                    size="sm"
                    onClick={() => setTarget(r)}
                    className="cursor-pointer bg-[#003B3B] text-white hover:bg-[#00504D]"
                  >
                    Schedule interview
                  </Button>
                ) : (
                  <span className="text-xs text-[#829498]">
                    {r.status === "pending"
                      ? "Waiting for the bookkeeper"
                      : "—"}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}
      <Pagenation
        currentPage={page}
        totalItems={data?.meta?.total ?? rows.length}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />
      {target && (
        <ScheduleDialog
          key={target._id}
          request={target}
          onClose={() => setTarget(null)}
        />
      )}
    </section>
  );
}
