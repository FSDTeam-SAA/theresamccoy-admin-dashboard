"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { ReviewStatusBadge, type ReviewStatus } from "./review-status";

export type DetailItem = { label: string; value: ReactNode };
export type DetailSection = { title: string; items: DetailItem[] };

function isEmpty(value: ReactNode) {
  return (
    value === null ||
    value === undefined ||
    value === "" ||
    (Array.isArray(value) && value.length === 0)
  );
}

/** Read-only application details plus approve / reject actions. */
export function ReviewDialog({
  open,
  onOpenChange,
  title,
  subtitle,
  status,
  sections,
  note,
  requireRejectionReason = false,
  approveLabel,
  onApprove,
  onReject,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
  status: ReviewStatus;
  sections: DetailSection[];
  note?: ReactNode;
  requireRejectionReason?: boolean;
  /**
   * Shows the approve action even when already approved, with this label
   * (e.g. "Confirm changes" for an approved profile that changed).
   */
  approveLabel?: string;
  onApprove: () => Promise<void>;
  onReject: (reason?: string) => Promise<void>;
}) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState<"approve" | "reject" | null>(null);
  const [error, setError] = useState("");

  function close(next: boolean) {
    if (!next) {
      setRejecting(false);
      setReason("");
      setError("");
    }
    onOpenChange(next);
  }

  async function run(action: "approve" | "reject") {
    if (action === "reject" && requireRejectionReason && !reason.trim()) {
      setError("Enter a reason so the applicant knows what to change.");
      return;
    }
    setPending(action);
    setError("");
    try {
      if (action === "approve") await onApprove();
      else await onReject(reason.trim() || undefined);
      close(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Action failed.");
    } finally {
      setPending(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[90dvh] gap-0 overflow-y-auto rounded-lg border-0 bg-[#F8F8F8] p-5 text-[#172B2B] sm:max-w-[720px]">
        <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
        <DialogDescription className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#8A999C]">
          {subtitle}
          <ReviewStatusBadge status={status} />
        </DialogDescription>
        {note && (
          <div className="mt-4 rounded-md border border-[#FF9F94] bg-[#FFF5F3] p-3 text-sm text-[#7A271A]">
            {note}
          </div>
        )}
        {sections.map((section) => {
          const items = section.items.filter((item) => !isEmpty(item.value));
          if (!items.length) return null;
          return (
            <section key={section.title} className="mt-5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[#8A999C]">
                {section.title}
              </h3>
              <dl className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {items.map((item) => (
                  <div
                    key={item.label}
                    className="min-w-0 rounded-lg bg-white px-3.5 py-2.5 shadow-[2px_4px_7px_#0000000d]"
                  >
                    <dt className="text-[11px] text-[#8A999C]">{item.label}</dt>
                    <dd className="mt-0.5 break-words text-sm text-[#222727]">
                      {Array.isArray(item.value)
                        ? item.value.join(", ")
                        : item.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          );
        })}

        {rejecting && (
          <div className="mt-5">
            <label
              htmlFor="rejection-reason"
              className="text-sm font-medium text-[#354440]"
            >
              Rejection reason{requireRejectionReason ? " (required)" : ""}
            </label>
            <textarea
              id="rejection-reason"
              value={reason}
              maxLength={1000}
              onChange={(event) => setReason(event.target.value)}
              rows={3}
              className="mt-1.5 w-full rounded-md border border-[#CDDCDA] bg-white p-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[#7FA6A3]/40"
            />
          </div>
        )}
        {error && (
          <p role="alert" className="mt-3 text-sm text-red-600">
            {error}
          </p>
        )}

        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button
            variant="outline"
            className="h-11 cursor-pointer"
            onClick={() => close(false)}
          >
            Close
          </Button>
          {status !== "rejected" &&
            (rejecting ? (
              <Button
                className="h-11 cursor-pointer bg-red-600 text-white hover:bg-red-700"
                disabled={pending !== null}
                onClick={() => run("reject")}
              >
                {pending === "reject" ? "Rejecting…" : "Confirm rejection"}
              </Button>
            ) : (
              <Button
                variant="outline"
                className="h-11 cursor-pointer border-red-200 text-red-600 hover:bg-red-50"
                onClick={() => setRejecting(true)}
              >
                Reject
              </Button>
            ))}
          {(status !== "approved" || approveLabel) && !rejecting && (
            <Button
              className="h-11 cursor-pointer bg-[#003B3B] text-white hover:bg-[#00504D]"
              disabled={pending !== null}
              onClick={() => run("approve")}
            >
              {pending === "approve" ? "Saving…" : (approveLabel ?? "Approve")}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
