export const QUESTION_TYPES = [
  "text",
  "textarea",
  "number",
  "select",
  "radio",
  "checkbox",
  "sub_question",
  "table",
] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];
export const SIMPLE_TYPES = [
  "text",
  "textarea",
  "number",
  "select",
  "radio",
  "checkbox",
] as const;
export const COLUMN_TYPES = [
  "text",
  "number",
  "currency",
  "select",
  "checkbox",
  "readonly",
] as const;

export type Option = { label: string; value: string };
export type SubQuestion = {
  label: string;
  question: string;
  type: (typeof SIMPLE_TYPES)[number];
  required: boolean;
  options: Option[];
};
export type Column = {
  key: string;
  label: string;
  inputType: (typeof COLUMN_TYPES)[number];
  required: boolean;
  options: string[];
};
export type Row = { label: string; cells: { key: string; value: string }[] };

export type Question = {
  number: string;
  title: string;
  description: string;
  type: QuestionType;
  required: boolean;
  placeholder: string;
  options: Option[];
  subQuestions: SubQuestion[];
  columns: Column[];
  rows: Row[];
};
export type Section = {
  sectionNumber: number;
  title: string;
  description: string;
  questions: Question[];
};
export type FormDraft = {
  title: string;
  description: string;
  durationMinutes: number;
  prerequisiteFormId: string;
  sections: Section[];
};

export type FormSummary = {
  _id: string;
  title: string;
  description?: string;
  status: "draft" | "published" | "inactive";
  version: number;
  durationMinutes?: number;
  prerequisiteFormId?: string;
  sections?: { questions?: unknown[] }[];
  updatedAt?: string;
};

export const emptyQuestion = (number = "1A"): Question => ({
  number,
  title: "",
  description: "",
  type: "text",
  required: false,
  placeholder: "",
  options: [],
  subQuestions: [],
  columns: [],
  rows: [],
});
export const emptySection = (n: number): Section => ({
  sectionNumber: n,
  title: "",
  description: "",
  questions: [emptyQuestion(`${n}A`)],
});
export const emptyForm = (): FormDraft => ({
  title: "",
  description: "",
  durationMinutes: 45,
  prerequisiteFormId: "",
  sections: [emptySection(1)],
});

const needsOptions = (t: string) => ["select", "radio", "checkbox"].includes(t);

/** Server DTO: whitelisted fields only, no ids, and only the parts each type uses. */
export function toPayload(form: FormDraft) {
  return {
    title: form.title.trim(),
    description: form.description.trim() || undefined,
    durationMinutes: form.durationMinutes,
    prerequisiteFormId: form.prerequisiteFormId || undefined,
    sections: form.sections.map((s, si) => ({
      sectionNumber: s.sectionNumber,
      title: s.title.trim(),
      description: s.description.trim() || undefined,
      order: si,
      questions: s.questions.map((q, qi) => ({
        number: q.number.trim(),
        title: q.title.trim(),
        description: q.description.trim() || undefined,
        type: q.type,
        required: q.required,
        placeholder: q.placeholder || undefined,
        order: qi,
        options: needsOptions(q.type) ? q.options : undefined,
        subQuestions:
          q.type === "sub_question"
            ? q.subQuestions.map((x) => ({
                ...x,
                options: needsOptions(x.type) ? x.options : undefined,
              }))
            : undefined,
        columns: q.type === "table" ? q.columns : undefined,
        rows:
          q.type === "table"
            ? q.rows.map((r) => ({
                label: r.label,
                cells: r.cells
                  .filter((c) => c.value !== "")
                  .map((c) => ({ key: c.key, value: c.value })),
              }))
            : undefined,
      })),
    })),
  };
}

/** Why a draft can't be saved, or null. */
export function validate(form: FormDraft): string | null {
  if (!form.title.trim()) return "Give the assessment a title.";
  if (form.sections.length === 0) return "Add at least one section.";
  for (const s of form.sections) {
    if (!s.title.trim()) return `Section ${s.sectionNumber} needs a title.`;
    if (s.questions.length === 0)
      return `Section ${s.sectionNumber} needs at least one question.`;
    for (const q of s.questions) {
      const at = `Question ${q.number || "?"}`;
      if (!q.number.trim() || !q.title.trim())
        return `${at} needs a number and a title.`;
      if (
        needsOptions(q.type) &&
        q.options.filter((o) => o.label.trim()).length < 2
      )
        return `${at} needs at least two options.`;
      if (q.type === "sub_question" && q.subQuestions.length === 0)
        return `${at} needs at least one sub-question.`;
      if (q.type === "table" && (q.columns.length === 0 || q.rows.length === 0))
        return `${at} needs at least one column and one row.`;
    }
  }
  return null;
}

type ServerOption = { label: string; value: string };
type ServerForm = {
  title?: string;
  description?: string;
  durationMinutes?: number;
  prerequisiteFormId?: string;
  sections?: {
    sectionNumber: number;
    title?: string;
    description?: string;
    questions?: {
      number?: string;
      title?: string;
      description?: string;
      type: QuestionType;
      required?: boolean;
      placeholder?: string;
      options?: ServerOption[];
      subQuestions?: {
        label: string;
        question: string;
        type: SubQuestion["type"];
        required?: boolean;
        options?: ServerOption[];
      }[];
      columns?: {
        key: string;
        label: string;
        inputType: Column["inputType"];
        required?: boolean;
        options?: string[];
      }[];
      rows?: { label?: string; cells?: { key: string; value?: unknown }[] }[];
    }[];
  }[];
};

const opts = (o: ServerOption[] = []): Option[] =>
  o.map(({ label, value }) => ({ label, value }));

/** Server form -> editable draft. */
export function fromServer(f: ServerForm): FormDraft {
  return {
    title: f.title ?? "",
    description: f.description ?? "",
    durationMinutes: f.durationMinutes ?? 45,
    prerequisiteFormId: f.prerequisiteFormId
      ? String(f.prerequisiteFormId)
      : "",
    sections: (f.sections ?? []).map((s) => ({
      sectionNumber: s.sectionNumber,
      title: s.title ?? "",
      description: s.description ?? "",
      questions: (s.questions ?? []).map((q) => ({
        number: q.number ?? "",
        title: q.title ?? "",
        description: q.description ?? "",
        type: q.type,
        required: !!q.required,
        placeholder: q.placeholder ?? "",
        options: opts(q.options),
        subQuestions: (q.subQuestions ?? []).map((x) => ({
          label: x.label,
          question: x.question,
          type: x.type,
          required: !!x.required,
          options: opts(x.options),
        })),
        columns: (q.columns ?? []).map((c) => ({
          key: c.key,
          label: c.label,
          inputType: c.inputType,
          required: !!c.required,
          options: c.options ?? [],
        })),
        rows: (q.rows ?? []).map((r) => ({
          label: r.label ?? "",
          cells: (r.cells ?? []).map((c) => ({
            key: c.key,
            value: c.value == null ? "" : String(c.value),
          })),
        })),
      })),
    })),
  };
}
