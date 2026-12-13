"use client";

import { useState } from "react";
import Link from "next/link";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import DeleteModal from "@/components/deleteModal/DeleteModal";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useDeleteForm, useForms, usePublishForm } from "./api";
import type { FormSummary } from "./types";

const STATUS = {
  published: "border-green-300 bg-green-50 text-green-700",
  draft: "border-amber-300 bg-amber-50 text-amber-700",
  inactive: "border-slate-300 bg-slate-50 text-slate-600",
};

export default function FormList() {
  const { data, isLoading, error } = useForms();
  const publish = usePublishForm();
  const remove = useDeleteForm();
  const [deleting, setDeleting] = useState<FormSummary | null>(null);
  const titleOf = (id?: string) => data?.find((f) => f._id === id)?.title;

  const onPublish = async (f: FormSummary) => {
    try {
      await publish.mutateAsync(f._id);
      toast.success(`“${f.title}” is live for bookkeepers`);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-[#718589]">
          Build the skills assessments bookkeepers take during vetting.
        </p>
        <Button
          asChild
          className="h-11 cursor-pointer bg-[#003B3B] text-white hover:bg-[#00504D]"
        >
          <Link href="/assessments/new">
            <Plus className="size-4" aria-hidden="true" />
            New assessment
          </Link>
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {errorMessage(error, "We couldn't load assessments.")}
        </p>
      ) : isLoading ? (
        <p className="text-sm text-[#718589]">Loading…</p>
      ) : !data?.length ? (
        <p className="rounded-lg bg-white p-8 text-center text-sm text-[#718589]">
          No assessments yet. Create the first one.
        </p>
      ) : (
        <ul className="space-y-3">
          {data.map((f) => {
            const questions = (f.sections ?? []).reduce(
              (n, s) => n + (s.questions?.length ?? 0),
              0,
            );
            return (
              <li
                key={f._id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E3EAE7] bg-white p-4"
              >
                <div className="min-w-0 space-y-1">
                  <p className="flex items-center gap-2 text-[15px] font-medium text-[#153237]">
                    {f.title}
                    <span
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-[10px] capitalize",
                        STATUS[f.status],
                      )}
                    >
                      {f.status}
                    </span>
                  </p>
                  <p className="text-xs text-[#718589]">
                    v{f.version} · {questions} questions ·{" "}
                    {f.durationMinutes ?? 45} min{f.timed ? " (timed)" : ""}
                    {f.prerequisiteFormId
                      ? ` · requires “${titleOf(f.prerequisiteFormId) ?? "another assessment"}” approved`
                      : ""}
                    {f.updatedAt ? ` · updated ${formatDate(f.updatedAt)}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {f.status !== "published" && (
                    <Button
                      size="sm"
                      disabled={publish.isPending}
                      onClick={() => void onPublish(f)}
                      className="cursor-pointer bg-[#003B3B] text-white hover:bg-[#00504D]"
                    >
                      Publish
                    </Button>
                  )}
                  <Link
                    href={`/assessments/${f._id}`}
                    aria-label={`Edit ${f.title}`}
                    className="flex size-9 items-center justify-center rounded-md border border-[#C8DCD6] bg-[#EDF5F2] text-[#00504D] hover:bg-[#DDEAE6]"
                  >
                    <Pencil className="size-4" />
                  </Link>
                  <button
                    type="button"
                    aria-label={`Delete ${f.title}`}
                    onClick={() => setDeleting(f)}
                    className="flex size-9 cursor-pointer items-center justify-center rounded-md border border-red-200 bg-red-50 text-red-600 hover:bg-red-100"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <DeleteModal
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this assessment?"
        description={`“${deleting?.title ?? ""}” and its questions will be removed. Existing submissions stay but lose their question text.`}
        onConfirm={async () => {
          if (deleting) {
            await remove.mutateAsync(deleting._id);
            toast.success("Assessment deleted");
          }
        }}
      />
    </section>
  );
}
