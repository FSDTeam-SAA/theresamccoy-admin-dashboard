export const QUESTION_TYPES = [
  "text",
  "textarea",
  "number",
  "select",
  "radio",
  "checkbox",
  "sub_question",
  "table",
  "case_study",
  "practical",
] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];
export const QUESTION_TYPE_LABELS: Partial<Record<QuestionType, string>> = {
  sub_question: "sub question",
  case_study: "Case study",
  practical: "Practical task",
};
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

/** Single-choice types that can carry an answer key (graded in code). */
export const isKeyed = (t: string) => t === "select" || t === "radio";
/** Written-answer types marked against a rubric (by the AI service). */
export const isRubric = (t: string) => t === "case_study" || t === "practical";

export const MAX_RUBRIC_ROWS = 20;
export const MAX_CRITERION_LENGTH = 300;

export type Option = { label: string; value: string };
export type SubQuestion = {
  label: string;
  question: string;
  type: (typeof SIMPLE_TYPES)[number];
  required: boolean;
  options: Option[];
  /** Answer key: the `value` of the correct option, or null (AI marks it). */
  correctOption: string | null;
};
export type Column = {
  key: string;
  label: string;
  inputType: (typeof COLUMN_TYPES)[number];
  required: boolean;
  options: string[];
};
export type Row = { label: string; cells: { key: string; value: string }[] };
export type RubricCriterion = { criterion: string; maxPoints: number };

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
  /** Answer key: the `value` of the correct option, or null (AI marks it). */
  correctOption: string | null;
  /** Weight of a choice question in the overall score (0–100). */
  points: number;
  rubric: RubricCriterion[];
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
  /** Enforce durationMinutes on the server from the attempt's start. */
  timed: boolean;
  /** Industry-standard score (0–100) results are compared against. */
  benchmarkScore: number;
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
  timed?: boolean;
  benchmarkScore?: number;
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
  correctOption: null,
  points: 1,
  rubric: [],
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
  timed: false,
  benchmarkScore: 70,
  prerequisiteFormId: "",
  sections: [emptySection(1)],
});

const needsOptions = (t: string) => ["select", "radio", "checkbox"].includes(t);

/** The key if it still names one of the options, otherwise null. */
export const keepKey = (options: Option[], key: string | null) =>
  key && options.some((o) => o.value === key) ? key : null;

/** Server DTO: whitelisted fields only, no ids, and only the parts each type uses. */
export function toPayload(form: FormDraft) {
  return {
    title: form.title.trim(),
    description: form.description.trim() || undefined,
    durationMinutes: form.durationMinutes,
    timed: form.timed,
    benchmarkScore: form.benchmarkScore,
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
        correctOption: isKeyed(q.type) ? q.correctOption : undefined,
        points: isKeyed(q.type) ? q.points : undefined,
        rubric: isRubric(q.type)
          ? q.rubric.map((c) => ({
              criterion: c.criterion.trim(),
              maxPoints: c.maxPoints,
            }))
          : undefined,
        subQuestions:
          q.type === "sub_question"
            ? q.subQuestions.map((x) => ({
                ...x,
                options: needsOptions(x.type) ? x.options : undefined,
                correctOption: isKeyed(x.type) ? x.correctOption : undefined,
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

const inRange = (n: number, min: number, max: number) =>
  Number.isFinite(n) && n >= min && n <= max;

/** Why a question's scoring setup can't be saved, or null (mirrors the API). */
function scoringProblem(q: Question, at: string): string | null {
  if (isKeyed(q.type)) {
    if (q.correctOption && !keepKey(q.options, q.correctOption))
      return `${at}: the answer key must be one of its options.`;
    if (!inRange(q.points, 0, 100))
      return `${at}: points must be between 0 and 100.`;
  }
  if (isRubric(q.type)) {
    if (q.rubric.length === 0)
      return `${at}: case-study and practical questions need at least one rubric criterion.`;
    if (q.rubric.length > MAX_RUBRIC_ROWS)
      return `${at}: a rubric can have at most ${MAX_RUBRIC_ROWS} criteria.`;
    for (const [i, c] of q.rubric.entries()) {
      if (!c.criterion.trim())
        return `${at}: describe rubric criterion ${i + 1}.`;
      if (c.criterion.trim().length > MAX_CRITERION_LENGTH)
        return `${at}: rubric criterion ${i + 1} is longer than ${MAX_CRITERION_LENGTH} characters.`;
      if (!Number.isInteger(c.maxPoints) || !inRange(c.maxPoints, 1, 100))
        return `${at}: rubric criterion ${i + 1} needs whole max points from 1 to 100.`;
    }
  }
  if (q.type === "sub_question")
    for (const s of q.subQuestions)
      if (
        isKeyed(s.type) &&
        s.correctOption &&
        !keepKey(s.options, s.correctOption)
      )
        return `${at}${s.label}: the answer key must be one of its options.`;
  return null;
}

/** Why a draft can't be saved, or null. */
export function validate(form: FormDraft): string | null {
  if (!form.title.trim()) return "Give the assessment a title.";
  if (
    !Number.isInteger(form.durationMinutes) ||
    !inRange(form.durationMinutes, 1, 480)
  )
    return "Duration must be a whole number of minutes from 1 to 480.";
  if (!inRange(form.benchmarkScore, 0, 100))
    return "Industry standard score must be between 0 and 100.";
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
      const problem = scoringProblem(q, at);
      if (problem) return problem;
    }
  }
  return null;
}

type ServerOption = { label: string; value: string };
type ServerForm = {
  title?: string;
  description?: string;
  durationMinutes?: number;
  timed?: boolean;
  benchmarkScore?: number;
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
      correctOption?: string | null;
      points?: number;
      rubric?: { criterion: string; maxPoints: number }[];
      subQuestions?: {
        label: string;
        question: string;
        type: SubQuestion["type"];
        required?: boolean;
        options?: ServerOption[];
        correctOption?: string | null;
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

/** The API also accepts a key given as an option label; the editor keys by value. */
const keyFromServer = (options: Option[], key?: string | null) =>
  key
    ? (options.find((o) => o.value === key || o.label === key)?.value ?? key)
    : null;

/** Server form -> editable draft. */
export function fromServer(f: ServerForm): FormDraft {
  return {
    title: f.title ?? "",
    description: f.description ?? "",
    durationMinutes: f.durationMinutes ?? 45,
    timed: !!f.timed,
    benchmarkScore: f.benchmarkScore ?? 70,
    prerequisiteFormId: f.prerequisiteFormId
      ? String(f.prerequisiteFormId)
      : "",
    sections: (f.sections ?? []).map((s) => ({
      sectionNumber: s.sectionNumber,
      title: s.title ?? "",
      description: s.description ?? "",
      questions: (s.questions ?? []).map((q) => {
        const options = opts(q.options);
        return {
          number: q.number ?? "",
          title: q.title ?? "",
          description: q.description ?? "",
          type: q.type,
          required: !!q.required,
          placeholder: q.placeholder ?? "",
          options,
          correctOption: keyFromServer(options, q.correctOption),
          points: q.points ?? 1,
          rubric: (q.rubric ?? []).map((c) => ({
            criterion: c.criterion,
            maxPoints: c.maxPoints,
          })),
          subQuestions: (q.subQuestions ?? []).map((x) => {
            const subOptions = opts(x.options);
            return {
              label: x.label,
              question: x.question,
              type: x.type,
              required: !!x.required,
              options: subOptions,
              correctOption: keyFromServer(subOptions, x.correctOption),
            };
          }),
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
        };
      }),
    })),
  };
}
