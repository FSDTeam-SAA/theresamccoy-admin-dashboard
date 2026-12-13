"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import DeleteModal from "@/components/deleteModal/DeleteModal";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { errorMessage } from "@/lib/api";
import { useDeletePlan, usePlans, useSavePlan, type Plan } from "./api";

function PlanDialog({
  plan,
  onClose,
}: {
  plan: Plan | "new" | null;
  onClose: () => void;
}) {
  const editing = plan && plan !== "new" ? plan : undefined;
  const save = useSavePlan(editing?._id);
  const [name, setName] = useState(editing?.planName ?? "");
  const [price, setPrice] = useState(editing ? String(editing.price) : "");
  const [days, setDays] = useState(String(editing?.durationDays ?? 0));
  const [features, setFeatures] = useState(
    (editing?.features ?? []).join("\n"),
  );
  const [error, setError] = useState<string | null>(null);
  const daysNum = Number(days);
  const valid =
    name.trim() &&
    price !== "" &&
    Number(price) >= 0 &&
    days !== "" &&
    Number.isInteger(daysNum) &&
    daysNum >= 0 &&
    daysNum <= 3650;

  const submit = async () => {
    setError(null);
    try {
      await save.mutateAsync({
        planName: name.trim(),
        price: Number(price),
        durationDays: daysNum,
        features: features
          .split("\n")
          .map((f) => f.trim())
          .filter(Boolean),
      });
      toast.success(editing ? "Plan updated" : "Plan created");
      onClose();
    } catch (e) {
      setError(errorMessage(e, "Could not save the plan."));
    }
  };

  return (
    <Dialog open={!!plan} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="bg-white sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit plan" : "New plan"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <label className="block text-xs">
            Plan name
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 h-10"
            />
          </label>
          <label className="block text-xs">
            Price (USD)
            <Input
              type="number"
              min={0}
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="mt-1 h-10"
            />
          </label>
          <label className="block text-xs">
            Duration in days, 0 = one-off
            <Input
              type="number"
              min={0}
              max={3650}
              step={1}
              value={days}
              onChange={(e) => setDays(e.target.value)}
              className="mt-1 h-10 w-32"
            />
          </label>
          <label className="block text-xs">
            Features (one per line)
            <textarea
              value={features}
              onChange={(e) => setFeatures(e.target.value)}
              rows={4}
              className="mt-1 w-full rounded-md border border-[#CDDCDA] p-2 text-sm"
            />
          </label>
          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          <Button
            disabled={!valid || save.isPending}
            onClick={() => void submit()}
            className="w-full cursor-pointer bg-[#003B3B] text-white hover:bg-[#00504D]"
          >
            {save.isPending ? "Saving…" : "Save plan"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Subscription plans shown on the website's pricing section. */
export default function PlanList() {
  const { data, isLoading, error } = usePlans();
  const remove = useDeletePlan();
  const [editing, setEditing] = useState<Plan | "new" | null>(null);
  const [deleting, setDeleting] = useState<Plan | null>(null);

  return (
    <section className="space-y-5">
      <div className="flex justify-end">
        <Button
          onClick={() => setEditing("new")}
          className="cursor-pointer bg-[#003B3B] text-white hover:bg-[#00504D]"
        >
          <Plus className="size-4" aria-hidden="true" />
          New plan
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {errorMessage(error, "We couldn't load plans.")}
        </p>
      ) : isLoading ? (
        <p className="text-sm text-[#718589]">Loading…</p>
      ) : !data?.length ? (
        <p className="rounded-lg bg-white p-8 text-center text-sm text-[#718589]">
          No plans yet.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((p) => (
            <li
              key={p._id}
              className="space-y-3 rounded-lg border border-[#E3EAE7] bg-white p-4"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-[15px] font-semibold text-[#153237]">
                    {p.planName}
                  </h2>
                  <p className="text-xl text-[#003B3B]">${p.price}</p>
                  <p className="text-xs text-[#718589]">
                    {p.durationDays
                      ? `${p.durationDays} days`
                      : "One-off, never lapses"}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    aria-label={`Edit ${p.planName}`}
                    onClick={() => setEditing(p)}
                    className="flex size-8 cursor-pointer items-center justify-center rounded-md border border-[#C8DCD6] bg-[#EDF5F2] text-[#00504D]"
                  >
                    <Pencil className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${p.planName}`}
                    onClick={() => setDeleting(p)}
                    className="flex size-8 cursor-pointer items-center justify-center rounded-md border border-red-200 bg-red-50 text-red-600"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>
              <ul className="list-disc pl-5 text-xs text-[#354440]">
                {(p.features ?? []).map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <PlanDialog
          key={editing === "new" ? "new" : editing._id}
          plan={editing}
          onClose={() => setEditing(null)}
        />
      )}
      <DeleteModal
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this plan?"
        description={`“${deleting?.planName ?? ""}” will no longer be offered. Existing payments are kept.`}
        onConfirm={async () => {
          if (deleting) {
            await remove.mutateAsync(deleting._id);
            toast.success("Plan deleted");
          }
        }}
      />
    </section>
  );
}
