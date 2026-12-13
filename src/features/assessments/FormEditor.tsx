"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessage } from "@/lib/api";
import { useForm, useForms, useSaveForm } from "./api";
import { AnswerKeyField, ChoiceScoring, RubricEditor } from "./ScoringFields";
import {
  COLUMN_TYPES,
  QUESTION_TYPES,
  QUESTION_TYPE_LABELS,
  SIMPLE_TYPES,
  emptyForm,
  emptyQuestion,
  emptySection,
  fromServer,
  isKeyed,
  isRubric,
  keepKey,
  validate,
  type Column,
  type FormDraft,
  type Option,
  type Question,
  type Row,
  type Section,
  type SubQuestion,
} from "./types";

const field = "mt-1 h-10 border-[#CDDCDA]";
const box = "space-y-3 rounded-lg border border-[#E3EAE7] bg-white p-4";
const select =
  "mt-1 h-10 w-full rounded-md border border-[#CDDCDA] bg-white px-2 text-sm";
const linkBtn = "cursor-pointer text-xs text-[#245858] underline";
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "") || "col";

function OptionsEditor({
  options,
  onChange,
  label,
}: {
  options: Option[];
  onChange: (o: Option[]) => void;
  label: string;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs text-[#718589]">{label}</p>
      {options.map((o, i) => (
        <div key={i} className="flex gap-2">
          <Input
            aria-label={`Option ${i + 1}`}
            value={o.label}
            onChange={(e) =>
              onChange(
                options.map((x, j) =>
                  j === i
                    ? { label: e.target.value, value: slug(e.target.value) }
                    : x,
                ),
              )
            }
            className="h-9"
            placeholder={`Option ${i + 1}`}
          />
          <button
            type="button"
            aria-label={`Remove option ${i + 1}`}
            onClick={() => onChange(options.filter((_, j) => j !== i))}
            className="cursor-pointer text-red-600"
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      ))}
      <button
        type="button"
        className={linkBtn}
        onClick={() => onChange([...options, { label: "", value: "" }])}
      >
        + Add option
      </button>
    </div>
  );
}

function QuestionEditor({
  q,
  onChange,
  onRemove,
}: {
  q: Question;
  onChange: (q: Question) => void;
  onRemove: () => void;
}) {
  const set = <K extends keyof Question>(k: K, v: Question[K]) =>
    onChange({ ...q, [k]: v });
  const needsOptions = ["select", "radio", "checkbox"].includes(q.type);
  const rubric = isRubric(q.type);
  const setSub = (i: number, p: Partial<SubQuestion>) =>
    set(
      "subQuestions",
      q.subQuestions.map((s, j) => (j === i ? { ...s, ...p } : s)),
    );
  const setCol = (i: number, p: Partial<Column>) =>
    set(
      "columns",
      q.columns.map((c, j) => (j === i ? { ...c, ...p } : c)),
    );
  const setRow = (i: number, p: Partial<Row>) =>
    set(
      "rows",
      q.rows.map((r, j) => (j === i ? { ...r, ...p } : r)),
    );
  const setCell = (ri: number, key: string, value: string) =>
    setRow(ri, {
      cells: [...q.rows[ri].cells.filter((c) => c.key !== key), { key, value }],
    });

  return (
    <fieldset className={box}>
      <legend className="sr-only">Question {q.number}</legend>
      <div className="grid gap-3 sm:grid-cols-[90px_1fr_170px]">
        <label className="text-xs">
          Number
          <Input
            value={q.number}
            onChange={(e) => set("number", e.target.value)}
            className={field}
          />
        </label>
        <label className="text-xs">
          Question
          <Input
            value={q.title}
            onChange={(e) => set("title", e.target.value)}
            className={field}
          />
        </label>
        <label className="text-xs">
          Type
          <select
            value={q.type}
            onChange={(e) => set("type", e.target.value as Question["type"])}
            className={select}
          >
            {QUESTION_TYPES.map((t) => (
              <option key={t} value={t}>
                {QUESTION_TYPE_LABELS[t] ?? t.replace("_", " ")}
              </option>
            ))}
          </select>
        </label>
      </div>
      {rubric ? (
        <label className="block text-xs">
          {q.type === "case_study" ? "Scenario" : "Task"} (shown to the
          candidate)
          <textarea
            value={q.description}
            onChange={(e) => set("description", e.target.value)}
            rows={5}
            className="mt-1 w-full rounded-md border border-[#CDDCDA] p-2 text-sm"
          />
        </label>
      ) : (
        <label className="block text-xs">
          Help text (optional)
          <Input
            value={q.description}
            onChange={(e) => set("description", e.target.value)}
            className={field}
          />
        </label>
      )}
      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={q.required}
            onChange={(e) => set("required", e.target.checked)}
          />
          Required
        </label>
        <button
          type="button"
          onClick={onRemove}
          className="cursor-pointer text-xs text-red-600 underline"
        >
          Remove question
        </button>
      </div>

      {needsOptions && (
        <OptionsEditor
          label="Answer options"
          options={q.options}
          onChange={(o) =>
            onChange({
              ...q,
              options: o,
              correctOption: keepKey(o, q.correctOption),
            })
          }
        />
      )}

      {isKeyed(q.type) && (
        <ChoiceScoring
          options={q.options}
          correctOption={q.correctOption}
          points={q.points}
          onChange={(p) => onChange({ ...q, ...p })}
        />
      )}

      {rubric && (
        <RubricEditor rubric={q.rubric} onChange={(r) => set("rubric", r)} />
      )}

      {q.type === "sub_question" && (
        <div className="space-y-3">
          {q.subQuestions.map((s, i) => (
            <div key={i} className="space-y-2 rounded-md bg-[#F4F8F7] p-3">
              <div className="grid gap-2 sm:grid-cols-[60px_1fr_140px]">
                <Input
                  aria-label={`Sub-question ${i + 1} label`}
                  value={s.label}
                  onChange={(e) => setSub(i, { label: e.target.value })}
                  placeholder="a"
                  className="h-9"
                />
                <Input
                  aria-label={`Sub-question ${i + 1} text`}
                  value={s.question}
                  onChange={(e) => setSub(i, { question: e.target.value })}
                  placeholder="Question"
                  className="h-9"
                />
                <select
                  aria-label={`Sub-question ${i + 1} type`}
                  value={s.type}
                  onChange={(e) =>
                    setSub(i, { type: e.target.value as SubQuestion["type"] })
                  }
                  className={select + " mt-0 h-9"}
                >
                  {SIMPLE_TYPES.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </div>
              {["select", "radio", "checkbox"].includes(s.type) && (
                <OptionsEditor
                  label="Options"
                  options={s.options}
                  onChange={(o) =>
                    setSub(i, {
                      options: o,
                      correctOption: keepKey(o, s.correctOption),
                    })
                  }
                />
              )}
              {isKeyed(s.type) && (
                <AnswerKeyField
                  label={`Sub-question ${i + 1} answer key`}
                  options={s.options}
                  value={s.correctOption}
                  onChange={(v) => setSub(i, { correctOption: v })}
                />
              )}
              <button
                type="button"
                className="cursor-pointer text-xs text-red-600 underline"
                onClick={() =>
                  set(
                    "subQuestions",
                    q.subQuestions.filter((_, j) => j !== i),
                  )
                }
              >
                Remove sub-question
              </button>
            </div>
          ))}
          <button
            type="button"
            className={linkBtn}
            onClick={() =>
              set("subQuestions", [
                ...q.subQuestions,
                {
                  label: String.fromCharCode(97 + q.subQuestions.length),
                  question: "",
                  type: "text",
                  required: false,
                  options: [],
                  correctOption: null,
                },
              ])
            }
          >
            + Add sub-question
          </button>
        </div>
      )}

      {q.type === "table" && (
        <div className="space-y-3">
          <p className="text-xs text-[#718589]">Columns</p>
          {q.columns.map((c, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[1fr_140px_auto]">
              <Input
                aria-label={`Column ${i + 1} label`}
                value={c.label}
                onChange={(e) =>
                  setCol(i, {
                    label: e.target.value,
                    key: slug(e.target.value),
                  })
                }
                placeholder="Column label"
                className="h-9"
              />
              <select
                aria-label={`Column ${i + 1} type`}
                value={c.inputType}
                onChange={(e) =>
                  setCol(i, {
                    inputType: e.target.value as Column["inputType"],
                  })
                }
                className={select + " mt-0 h-9"}
              >
                {COLUMN_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
              <button
                type="button"
                aria-label={`Remove column ${i + 1}`}
                onClick={() =>
                  set(
                    "columns",
                    q.columns.filter((_, j) => j !== i),
                  )
                }
                className="cursor-pointer text-red-600"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
          <button
            type="button"
            className={linkBtn}
            onClick={() =>
              set("columns", [
                ...q.columns,
                {
                  key: `col_${q.columns.length + 1}`,
                  label: "",
                  inputType: "text",
                  required: false,
                  options: [],
                },
              ])
            }
          >
            + Add column
          </button>
          <p className="text-xs text-[#718589]">
            Rows (fill a cell to show fixed text; leave it empty for the
            candidate to answer)
          </p>
          {q.rows.map((r, ri) => (
            <div key={ri} className="space-y-2 rounded-md bg-[#F4F8F7] p-3">
              <div className="flex gap-2">
                <Input
                  aria-label={`Row ${ri + 1} label`}
                  value={r.label}
                  onChange={(e) => setRow(ri, { label: e.target.value })}
                  placeholder="Row label"
                  className="h-9"
                />
                <button
                  type="button"
                  aria-label={`Remove row ${ri + 1}`}
                  onClick={() =>
                    set(
                      "rows",
                      q.rows.filter((_, j) => j !== ri),
                    )
                  }
                  className="cursor-pointer text-red-600"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                {q.columns.map((c) => (
                  <Input
                    key={c.key}
                    aria-label={`Row ${ri + 1} ${c.label || c.key}`}
                    placeholder={c.label || c.key}
                    value={r.cells.find((x) => x.key === c.key)?.value ?? ""}
                    onChange={(e) => setCell(ri, c.key, e.target.value)}
                    className="h-9"
                  />
                ))}
              </div>
            </div>
          ))}
          <button
            type="button"
            className={linkBtn}
            onClick={() => set("rows", [...q.rows, { label: "", cells: [] }])}
          >
            + Add row
          </button>
        </div>
      )}
    </fieldset>
  );
}

function SectionEditor({
  s,
  onChange,
  onRemove,
}: {
  s: Section;
  onChange: (s: Section) => void;
  onRemove: () => void;
}) {
  return (
    <section className="space-y-4">
      <div className="flex items-end gap-3">
        <label className="flex-1 text-xs">
          Section {s.sectionNumber} title
          <Input
            value={s.title}
            onChange={(e) => onChange({ ...s, title: e.target.value })}
            className={field}
          />
        </label>
        <button
          type="button"
          onClick={onRemove}
          className="cursor-pointer pb-2 text-xs text-red-600 underline"
        >
          Remove section
        </button>
      </div>
      {s.questions.map((q, i) => (
        <QuestionEditor
          key={i}
          q={q}
          onChange={(nq) =>
            onChange({
              ...s,
              questions: s.questions.map((x, j) => (j === i ? nq : x)),
            })
          }
          onRemove={() =>
            onChange({ ...s, questions: s.questions.filter((_, j) => j !== i) })
          }
        />
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="cursor-pointer"
        onClick={() =>
          onChange({
            ...s,
            questions: [
              ...s.questions,
              emptyQuestion(
                `${s.sectionNumber}${String.fromCharCode(65 + s.questions.length)}`,
              ),
            ],
          })
        }
      >
        <Plus className="size-4" aria-hidden="true" />
        Add question
      </Button>
    </section>
  );
}

function Editor({
  id,
  initial,
  isPublished,
}: {
  id?: string;
  initial: FormDraft;
  isPublished: boolean;
}) {
  const router = useRouter();
  const save = useSaveForm(id);
  const forms = useForms();
  const [form, setForm] = useState(initial);
  const [error, setError] = useState<string | null>(null);

  const onSave = async () => {
    const problem = validate(form);
    setError(problem);
    if (problem) return;
    try {
      await save.mutateAsync(form);
      toast.success(id ? "Assessment updated" : "Assessment created");
      router.push("/assessments");
    } catch (e) {
      setError(errorMessage(e, "Could not save the assessment."));
    }
  };

  return (
    <div className="space-y-6">
      <Link href="/assessments" className="text-sm text-[#245858] underline">
        ← Back to assessments
      </Link>
      {isPublished && (
        <p
          role="note"
          className="rounded-md bg-amber-50 p-3 text-xs text-amber-800"
        >
          This assessment is live. Saving creates a new version, and
          bookkeepers’ unsubmitted drafts will need to be reloaded.
        </p>
      )}
      <div className={box}>
        <label className="block text-xs">
          Title
          <Input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className={field}
          />
        </label>
        <label className="block text-xs">
          Description
          <textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            rows={2}
            className="mt-1 w-full rounded-md border border-[#CDDCDA] p-2 text-sm"
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <label className="block text-xs">
              Duration (minutes)
              <Input
                type="number"
                min={1}
                max={480}
                value={form.durationMinutes}
                aria-describedby="duration-help"
                onChange={(e) =>
                  setForm({
                    ...form,
                    durationMinutes: Number(e.target.value) || 45,
                  })
                }
                className={field}
              />
            </label>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={form.timed}
                aria-describedby="duration-help"
                onChange={(e) => setForm({ ...form, timed: e.target.checked })}
              />
              Enforce time limit
            </label>
            <p id="duration-help" className="text-xs text-[#718589]">
              {form.timed
                ? "Enforced by the server from the moment the candidate starts. When time runs out the attempt is submitted automatically and unanswered questions score zero."
                : "Shown to candidates as a guide only. Turn on “Enforce time limit” to stop the attempt when time runs out."}
            </p>
          </div>
          <div className="space-y-1">
            <label className="block text-xs">
              Industry standard score
              <Input
                type="number"
                min={0}
                max={100}
                value={
                  Number.isNaN(form.benchmarkScore) ? "" : form.benchmarkScore
                }
                aria-describedby="benchmark-help"
                onChange={(e) =>
                  setForm({
                    ...form,
                    benchmarkScore:
                      e.target.value === "" ? NaN : Number(e.target.value),
                  })
                }
                className={field}
              />
            </label>
            <p id="benchmark-help" className="text-xs text-[#718589]">
              0–100. Results are shown as meeting or below this standard.
            </p>
          </div>
          <label className="text-xs">
            Unlocked after approval of
            <select
              value={form.prerequisiteFormId}
              onChange={(e) =>
                setForm({ ...form, prerequisiteFormId: e.target.value })
              }
              className={select}
            >
              <option value="">Nothing — open to everyone</option>
              {(forms.data ?? [])
                .filter((f) => f._id !== id)
                .map((f) => (
                  <option key={f._id} value={f._id}>
                    {f.title}
                  </option>
                ))}
            </select>
          </label>
        </div>
      </div>
      {form.sections.map((s, i) => (
        <SectionEditor
          key={i}
          s={s}
          onChange={(ns) =>
            setForm({
              ...form,
              sections: form.sections.map((x, j) => (j === i ? ns : x)),
            })
          }
          onRemove={() =>
            setForm({
              ...form,
              sections: form.sections
                .filter((_, j) => j !== i)
                .map((x, j) => ({ ...x, sectionNumber: j + 1 })),
            })
          }
        />
      ))}
      <Button
        type="button"
        variant="outline"
        className="cursor-pointer"
        onClick={() =>
          setForm({
            ...form,
            sections: [
              ...form.sections,
              emptySection(form.sections.length + 1),
            ],
          })
        }
      >
        <Plus className="size-4" aria-hidden="true" />
        Add section
      </Button>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <Button
          disabled={save.isPending}
          onClick={() => void onSave()}
          className="cursor-pointer bg-[#003B3B] text-white hover:bg-[#00504D]"
        >
          {save.isPending
            ? "Saving…"
            : id
              ? "Save changes"
              : "Create assessment"}
        </Button>
        <Button asChild variant="outline">
          <Link href="/assessments">Cancel</Link>
        </Button>
      </div>
    </div>
  );
}

export default function FormEditor({ id }: { id?: string }) {
  const existing = useForm(id);
  if (!id) return <Editor initial={emptyForm()} isPublished={false} />;
  if (existing.isLoading)
    return <p className="text-sm text-[#718589]">Loading…</p>;
  if (existing.error || !existing.data)
    return (
      <p role="alert" className="text-sm text-red-600">
        {errorMessage(existing.error, "We couldn't load this assessment.")}
      </p>
    );
  return (
    <Editor
      id={id}
      initial={fromServer(existing.data as Parameters<typeof fromServer>[0])}
      isPublished={existing.data.status === "published"}
    />
  );
}
