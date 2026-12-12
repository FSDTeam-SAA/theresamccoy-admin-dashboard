"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiRequest, errorMessage } from "@/lib/api";

type Setting = {
  key: string;
  label: string;
  description: string;
  default: number;
  min: number;
  max: number;
  unit?: string;
  value: number;
};

function Form({ settings }: { settings: Setting[] }) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(settings.map((s) => [s.key, String(s.value)])),
  );
  const save = useMutation({
    mutationFn: (changes: Record<string, number>) =>
      apiRequest("/settings", { method: "PUT", body: changes }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["admin", "settings"] }),
  });

  const invalid = (s: Setting) => {
    const n = Number(draft[s.key]);
    return draft[s.key] === "" || !Number.isFinite(n) || n < s.min || n > s.max;
  };
  const changed = settings.filter((s) => Number(draft[s.key]) !== s.value);

  const onSave = async () => {
    try {
      await save.mutateAsync(
        Object.fromEntries(changed.map((s) => [s.key, Number(draft[s.key])])),
      );
      toast.success("Settings saved");
    } catch (e) {
      toast.error(errorMessage(e, "Could not save settings."));
    }
  };

  return (
    <div className="max-w-2xl space-y-4">
      {settings.map((s) => (
        <div
          key={s.key}
          className="space-y-2 rounded-lg border border-[#E3EAE7] bg-white p-4"
        >
          <label
            htmlFor={s.key}
            className="block text-sm font-medium text-[#153237]"
          >
            {s.label}
          </label>
          <p className="text-xs text-[#718589]">{s.description}</p>
          <div className="flex items-center gap-2">
            <Input
              id={s.key}
              type="number"
              min={s.min}
              max={s.max}
              step="any"
              value={draft[s.key]}
              onChange={(e) => setDraft({ ...draft, [s.key]: e.target.value })}
              aria-invalid={invalid(s)}
              className="h-10 w-32"
            />
            {s.unit && <span className="text-sm text-[#718589]">{s.unit}</span>}
            <span className="text-xs text-[#829498]">
              Allowed {s.min}–{s.max} · default {s.default}
            </span>
          </div>
          {invalid(s) && (
            <p role="alert" className="text-xs text-red-600">
              Enter a number from {s.min} to {s.max}.
            </p>
          )}
        </div>
      ))}
      <Button
        disabled={!changed.length || settings.some(invalid) || save.isPending}
        onClick={() => void onSave()}
        className="cursor-pointer bg-[#003B3B] text-white hover:bg-[#00504D]"
      >
        {save.isPending ? "Saving…" : "Save changes"}
      </Button>
    </div>
  );
}

export default function SettingsForm() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "settings"],
    queryFn: async () => (await apiRequest<Setting[]>("/settings")).data,
  });
  if (error)
    return (
      <p role="alert" className="text-sm text-red-600">
        {errorMessage(error, "We couldn't load settings.")}
      </p>
    );
  if (isLoading || !data)
    return <p className="text-sm text-[#718589]">Loading…</p>;
  return <Form key={data.map((s) => s.value).join("-")} settings={data} />;
}
