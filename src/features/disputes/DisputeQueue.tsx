"use client";

import { useState } from "react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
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
import { Pill, StatusTabs, Table, muted, td } from "@/features/marketplace/ui";
import { apiRequest, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";

type Person = { firstName?: string; lastName?: string; email?: string };
type Dispute = {
  _id: string;
  status: "open" | "under_review" | "resolved";
  reason: string;
  createdAt: string;
  raisedBy?: Person;
  engagementId?: {
    _id: string;
    projectTitle?: string;
    paymentStatus?: string;
    platformFeeCents?: number;
  } | null;
  thread: {
    _id?: string;
    role: string;
    text: string;
    at: string;
    authorId?: Person;
  }[];
  resolution?: { note?: string; refunded: boolean; resolvedAt?: string };
};

const PAGE_SIZE = 20;
const TABS = ["open", "under_review", "resolved", "all"] as const;
const name = (p?: Person) =>
  [p?.firstName, p?.lastName].filter(Boolean).join(" ") ||
  p?.email ||
  "Unknown";
const usd = (c?: number) =>
  typeof c === "number" ? `$${(c / 100).toFixed(2)}` : "";

function Detail({ id, onClose }: { id: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { data: d, error } = useQuery({
    queryKey: ["admin", "dispute", id],
    queryFn: async () => (await apiRequest<Dispute>(`/disputes/${id}`)).data,
  });
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const [refund, setRefund] = useState(false);
  const done = () => queryClient.invalidateQueries({ queryKey: ["admin"] });
  const reply = useMutation({
    mutationFn: (t: string) =>
      apiRequest(`/disputes/${id}/messages`, {
        method: "POST",
        body: { text: t },
      }),
    onSuccess: done,
  });
  const resolve = useMutation({
    mutationFn: () =>
      apiRequest(`/disputes/${id}/resolve`, {
        method: "POST",
        body: { note: note.trim() || undefined, refund },
      }),
    onSuccess: done,
  });

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      toast.success(ok);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  const canRefund = d?.engagementId?.paymentStatus === "paid";

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto bg-white sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>
            {d?.engagementId?.projectTitle ?? "Dispute"}
          </DialogTitle>
          <DialogDescription>
            {d
              ? `Raised by ${name(d.raisedBy)} · ${formatDate(d.createdAt)}`
              : "Loading…"}
          </DialogDescription>
        </DialogHeader>
        {error ? (
          <p role="alert" className="text-sm text-red-600">
            {errorMessage(error)}
          </p>
        ) : !d ? null : (
          <div className="space-y-4 text-sm">
            <p className="rounded-md bg-[#F4F8F7] p-3 whitespace-pre-wrap">
              {d.reason}
            </p>
            <ul aria-label="Conversation" className="space-y-2">
              {d.thread.map((m, i) => (
                <li
                  key={m._id ?? i}
                  className="rounded-md border border-[#EDF0EF] p-2"
                >
                  <p className="text-xs text-[#718589]">
                    {name(m.authorId)} ({m.role}) · {formatDate(m.at)}
                  </p>
                  <p className="whitespace-pre-wrap">{m.text}</p>
                </li>
              ))}
            </ul>
            {d.status === "resolved" ? (
              <p
                role="status"
                className="rounded-md bg-green-50 p-3 text-green-800"
              >
                Resolved
                {d.resolution?.refunded ? " — platform fee refunded" : ""}.{" "}
                {d.resolution?.note}
              </p>
            ) : (
              <>
                <div className="space-y-2">
                  <label className="block text-xs">
                    Message to the participant
                    <textarea
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      rows={2}
                      maxLength={5000}
                      className="mt-1 w-full rounded-md border border-[#CDDCDA] p-2 text-sm"
                    />
                  </label>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!text.trim() || reply.isPending}
                    onClick={() =>
                      void run(async () => {
                        await reply.mutateAsync(text.trim());
                        setText("");
                      }, "Message sent")
                    }
                    className="cursor-pointer"
                  >
                    Send message
                  </Button>
                </div>
                <div className="space-y-2 border-t border-[#EDF0EF] pt-3">
                  <label className="block text-xs">
                    Resolution note
                    <textarea
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      rows={2}
                      maxLength={2000}
                      className="mt-1 w-full rounded-md border border-[#CDDCDA] p-2 text-sm"
                    />
                  </label>
                  {canRefund && (
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={refund}
                        onChange={(e) => setRefund(e.target.checked)}
                      />
                      Refund the platform fee (
                      {usd(d.engagementId?.platformFeeCents)}) and cancel the
                      engagement
                    </label>
                  )}
                  <Button
                    disabled={resolve.isPending}
                    onClick={() =>
                      void run(async () => {
                        await resolve.mutateAsync();
                        onClose();
                      }, "Dispute resolved")
                    }
                    className="cursor-pointer bg-[#003B3B] text-white hover:bg-[#00504D]"
                  >
                    {resolve.isPending
                      ? "Resolving…"
                      : refund
                        ? "Refund and resolve"
                        : "Resolve dispute"}
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function DisputeQueue() {
  const [tab, setTab] = useState<string>("open");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const status = tab === "all" ? undefined : tab;
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "disputes", status, page],
    queryFn: () =>
      apiRequest<Dispute[]>("/disputes", {
        query: { status, page, limit: PAGE_SIZE },
      }),
    placeholderData: keepPreviousData,
  });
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
          {errorMessage(error, "We couldn't load disputes.")}
        </p>
      ) : (
        <Table
          heads={[
            "Project",
            "Raised by",
            "Reason",
            "Opened",
            "Status",
            "Action",
          ]}
          colSpan={6}
          loading={isLoading}
          empty={!isLoading && rows.length === 0}
        >
          {rows.map((d) => (
            <tr
              key={d._id}
              className="border-t border-[#EDF0EF] hover:bg-[#FAFCFB]"
            >
              <td className={td}>{d.engagementId?.projectTitle ?? "—"}</td>
              <td className={td}>{name(d.raisedBy)}</td>
              <td className={muted}>
                <span className="line-clamp-2 max-w-xs">{d.reason}</span>
              </td>
              <td className={muted}>{formatDate(d.createdAt)}</td>
              <td className="px-4 py-3.5">
                <Pill value={d.status} />
              </td>
              <td className="px-4 py-3.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setOpenId(d._id)}
                  className="cursor-pointer"
                >
                  {d.status === "resolved" ? "View" : "Handle"}
                </Button>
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
      {openId && (
        <Detail key={openId} id={openId} onClose={() => setOpenId(null)} />
      )}
    </section>
  );
}
