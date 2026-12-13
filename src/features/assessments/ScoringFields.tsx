"use client";

import { Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  MAX_CRITERION_LENGTH,
  MAX_RUBRIC_ROWS,
  type Option,
  type RubricCriterion,
} from "./types";

const select =
  "mt-1 h-10 w-full rounded-md border border-[#CDDCDA] bg-white px-2 text-sm";
const linkBtn = "cursor-pointer text-xs text-[#245858] underline";

/** Picks the correct option (stored by value); empty means the AI marks it. */
export function AnswerKeyField({
  options,
  value,
  onChange,
  label = "Answer key",
}: {
  options: Option[];
  value: string | null;
  onChange: (v: string | null) => void;
  label?: string;
}) {
  const choices = options.filter((o) => o.label.trim() && o.value);
  return (
    <label className="block text-xs">
      {label}
      <select
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
        className={select}
      >
        <option value="">No key — AI marks it</option>
        {choices.map((o, i) => (
          <option key={`${o.value}-${i}`} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Answer key + weight for a top-level select/radio question. */
export function ChoiceScoring({
  options,
  correctOption,
  points,
  onChange,
}: {
  options: Option[];
  correctOption: string | null;
  points: number;
  onChange: (p: { correctOption?: string | null; points?: number }) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
      <AnswerKeyField
        options={options}
        value={correctOption}
        onChange={(v) => onChange({ correctOption: v })}
      />
      <label className="text-xs">
        Points
        <Input
          type="number"
          min={0}
          max={100}
          value={Number.isNaN(points) ? "" : points}
          onChange={(e) =>
            onChange({
              points: e.target.value === "" ? NaN : Number(e.target.value),
            })
          }
          className="mt-1 h-10 border-[#CDDCDA]"
        />
      </label>
    </div>
  );
}

/** Marking criteria for case-study and practical questions. */
export function RubricEditor({
  rubric,
  onChange,
}: {
  rubric: RubricCriterion[];
  onChange: (r: RubricCriterion[]) => void;
}) {
  const total = rubric.reduce(
    (sum, c) => sum + (Number.isFinite(c.maxPoints) ? c.maxPoints : 0),
    0,
  );
  const setRow = (i: number, p: Partial<RubricCriterion>) =>
    onChange(rubric.map((c, j) => (j === i ? { ...c, ...p } : c)));

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <p className="text-xs text-[#718589]">
          Rubric — the AI marks the answer against each criterion
        </p>
        <p className="text-xs text-[#153237]" aria-live="polite">
          Total: {total} {total === 1 ? "point" : "points"}
        </p>
      </div>
      {rubric.length === 0 && (
        <p className="text-xs text-amber-700">
          Add at least one criterion — this question can’t be marked without a
          rubric.
        </p>
      )}
      {rubric.map((c, i) => (
        <div key={i} className="grid gap-2 sm:grid-cols-[1fr_110px_auto]">
          <Input
            aria-label={`Criterion ${i + 1}`}
            value={c.criterion}
            maxLength={MAX_CRITERION_LENGTH}
            onChange={(e) => setRow(i, { criterion: e.target.value })}
            placeholder="e.g. Identifies the timing difference"
            className="h-9"
          />
          <Input
            aria-label={`Criterion ${i + 1} max points`}
            type="number"
            min={1}
            max={100}
            step={1}
            value={Number.isNaN(c.maxPoints) ? "" : c.maxPoints}
            onChange={(e) =>
              setRow(i, {
                maxPoints:
                  e.target.value === "" ? NaN : Number(e.target.value),
              })
            }
            className="h-9"
          />
          <button
            type="button"
            aria-label={`Remove criterion ${i + 1}`}
            onClick={() => onChange(rubric.filter((_, j) => j !== i))}
            className="cursor-pointer text-red-600"
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      ))}
      {rubric.length < MAX_RUBRIC_ROWS ? (
        <button
          type="button"
          className={linkBtn}
          onClick={() => onChange([...rubric, { criterion: "", maxPoints: 5 }])}
        >
          + Add criterion
        </button>
      ) : (
        <p className="text-xs text-[#718589]">
          A rubric can have up to {MAX_RUBRIC_ROWS} criteria.
        </p>
      )}
    </div>
  );
}
