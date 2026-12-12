"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Pill, StatusTabs, Table, muted, td } from "@/features/marketplace/ui";
import { errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useAssignments, useReviewAssignment, type AssignmentRow } from "./api";

const safe = (u: string) => (/^https?:\/\//i.test(u) ? u : null);

function ReviewDialog({
  row,
  onClose,
}: {
  row: AssignmentRow;
  onClose: () => void;
}) {
  const review = useReviewAssignment();
  const [score, setScore] = useState(
    row.score !== undefined ? String(row.score) : "",
  );
  const [feedback, setFeedback] = useState(row.feedback ?? "");
  const [error, setError] = useState<string | null>(null);
  const n = Number(score);
  const valid = score !== "" && n >= 0 && n <= 100;
  const submit = async () => {
    setError(null);
    try {
      await review.mutateAsync({
        id: row._id,
        score: n,
        feedback: feedback.trim() || undefined,
      });
      toast.success("Review saved");
      onClose();
    } catch (e) {
      setError(errorMessage(e, "Could not save the review."));
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="bg-white sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>Review assignment</DialogTitle>
          <DialogDescription>
            {[row.userId?.firstName, row.userId?.lastName]
              .filter(Boolean)
              .join(" ")}{" "}
            · {row.courseId?.name}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <label className="block text-xs">
            Score (0–100)
            <Input
              type="number"
              min={0}
              max={100}
              value={score}
              onChange={(e) => setScore(e.target.value)}
              className="mt-1 h-10 w-32"
            />
          </label>
          <label className="block text-xs">
            Feedback for the bookkeeper
            <textarea
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              rows={4}
              maxLength={5000}
              className="mt-1 w-full rounded-md border border-[#CDDCDA] p-2 text-sm"
            />
          </label>
          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          <Button
            disabled={!valid || review.isPending}
            onClick={() => void submit()}
            className="w-full cursor-pointer bg-[#003B3B] text-white hover:bg-[#00504D]"
          >
            Save review
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function AssignmentReview() {
  const { data, isLoading, error } = useAssignments();
  const [tab, setTab] = useState<string>("submitted");
  const [target, setTarget] = useState<AssignmentRow | null>(null);
  const rows = (data ?? []).filter((r) => tab === "all" || r.status === tab);
  if (error)
    return (
      <p role="alert" className="text-sm text-red-600">
        {errorMessage(error, "We couldn't load assignments.")}
      </p>
    );
  return (
    <section className="space-y-5">
      <StatusTabs
        tabs={["submitted", "reviewed", "all"]}
        value={tab}
        onChange={setTab}
      />
      <Table
        heads={[
          "Bookkeeper",
          "Course",
          "File",
          "Updated",
          "Score",
          "Status",
          "Action",
        ]}
        colSpan={7}
        loading={isLoading}
        empty={!isLoading && rows.length === 0}
      >
        {rows.map((r) => {
          const link = safe(r.file);
          return (
            <tr
              key={r._id}
              className="border-t border-[#EDF0EF] hover:bg-[#FAFCFB]"
            >
              <td className={td}>
                {[r.userId?.firstName, r.userId?.lastName]
                  .filter(Boolean)
                  .join(" ") || "—"}
              </td>
              <td className={td}>{r.courseId?.name ?? "—"}</td>
              <td className={muted}>
                {link ? (
                  <a
                    href={link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline"
                  >
                    Open file
                  </a>
                ) : (
                  "—"
                )}
              </td>
              <td className={muted}>{formatDate(r.updatedAt)}</td>
              <td className={td}>{r.score ?? "—"}</td>
              <td className="px-4 py-3.5">
                <Pill
                  value={r.status === "reviewed" ? "completed" : "pending"}
                />
                <span className="sr-only">{r.status}</span>
              </td>
              <td className="px-4 py-3.5">
                <Button
                  size="sm"
                  variant="outline"
                  className="cursor-pointer"
                  onClick={() => setTarget(r)}
                >
                  {r.status === "reviewed" ? "Edit review" : "Review"}
                </Button>
              </td>
            </tr>
          );
        })}
      </Table>
      {target && (
        <ReviewDialog
          key={target._id}
          row={target}
          onClose={() => setTarget(null)}
        />
      )}
    </section>
  );
}
