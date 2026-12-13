"use client";

import { cn } from "@/lib/utils";
import {
  INTEGRITY_EVENT_TYPES,
  type Benchmark,
  type FormQuestion,
  type IntegrityEvent,
  type IntegrityEventType,
  type QuestionResult,
  type RubricResult,
  type SubmissionDetail,
} from "./api";

const panel = "space-y-3 rounded-lg border border-[#E3EAE7] bg-white p-4";
const heading = "text-sm font-semibold text-[#153237]";
const badge = "rounded-full border px-2 py-0.5 text-[11px] font-medium";
export const badgeStyles = {
  warn: "border-amber-300 bg-amber-50 text-amber-800",
  bad: "border-red-300 bg-red-50 text-red-700",
  good: "border-green-300 bg-green-50 text-green-700",
  info: "border-slate-300 bg-slate-50 text-slate-700",
} as const;

export function Badge({
  tone,
  children,
}: {
  tone: keyof typeof badgeStyles;
  children: React.ReactNode;
}) {
  return <span className={cn(badge, badgeStyles[tone])}>{children}</span>;
}

export const INTEGRITY_LABELS: Record<IntegrityEventType, string> = {
  tab_hidden: "Left the tab",
  window_blur: "Switched to another window",
  copy: "Copied text",
  paste: "Pasted text",
  context_menu: "Opened the right-click menu",
  fullscreen_exit: "Exited full screen",
  devtools_open: "Opened developer tools",
};

const pad = (n: number) => String(n).padStart(2, "0");
const time = (v?: string | null) => {
  const t = v ? new Date(v).getTime() : NaN;
  return Number.isNaN(t) ? null : t;
};

/** "+12:04" (or "+1:02:03") since the attempt started. */
export function offsetLabel(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h
    ? `+${h}:${pad(m)}:${pad(s % 60)}`
    : `+${pad(m)}:${pad(s % 60)}`;
}

/** "42 min", "1 h 5 min", "under a minute". */
export function durationLabel(ms: number) {
  const mins = Math.round(ms / 60000);
  if (mins < 1) return "under a minute";
  const h = Math.floor(mins / 60);
  return h ? `${h} h ${mins % 60} min` : `${mins} min`;
}

export function formatDateTime(v?: string | null) {
  const t = time(v);
  return t === null
    ? "—"
    : new Date(t).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      });
}

const ordinal = (n: number) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
};

/** Attempt number, start/submit times and how long the candidate took. */
export function AttemptPanel({ submission }: { submission: SubmissionDetail }) {
  const started = time(submission.startedAt);
  const submitted = time(submission.submittedAt);
  const form = submission.formId;
  return (
    <section aria-labelledby="attempt-info" className={panel}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="attempt-info" className={heading}>
          Attempt {submission.attempt ?? 1}
        </h2>
        {submission.autoSubmitted && (
          <Badge tone="warn">Auto-submitted — time ran out</Badge>
        )}
      </div>
      <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
        <div>
          <dt className="text-[#718589]">Started</dt>
          <dd className="text-sm text-[#153237]">
            {formatDateTime(submission.startedAt)}
          </dd>
        </div>
        <div>
          <dt className="text-[#718589]">Submitted</dt>
          <dd className="text-sm text-[#153237]">
            {formatDateTime(submission.submittedAt)}
          </dd>
        </div>
        <div>
          <dt className="text-[#718589]">Time taken</dt>
          <dd className="text-sm text-[#153237]">
            {started !== null && submitted !== null
              ? durationLabel(submitted - started)
              : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-[#718589]">Time limit</dt>
          <dd className="text-sm text-[#153237]">
            {form?.durationMinutes
              ? `${form.durationMinutes} min${form.timed ? " (enforced)" : " (guide)"}`
              : "—"}
          </dd>
        </div>
      </dl>
    </section>
  );
}

/** Browser integrity signals: per-type counts and a timeline. */
export function IntegrityPanel({
  events = [],
  flagged,
  startedAt,
}: {
  events?: IntegrityEvent[];
  flagged?: boolean;
  startedAt?: string | null;
}) {
  const start = time(startedAt);
  const sorted = [...events].sort(
    (a, b) => (time(a.at) ?? 0) - (time(b.at) ?? 0),
  );
  const counts = INTEGRITY_EVENT_TYPES.map(
    (t) => [t, events.filter((e) => e.type === t).length] as const,
  ).filter(([, n]) => n > 0);

  return (
    <section aria-labelledby="integrity" className={panel}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="integrity" className={heading}>
          Integrity
        </h2>
        {flagged && <Badge tone="bad">Flagged</Badge>}
      </div>
      {flagged && (
        <p className="text-xs text-red-700">
          This attempt reached the integrity flag threshold. Check the timeline
          before approving.
        </p>
      )}
      {events.length === 0 ? (
        <p className="text-xs text-[#718589]">
          No integrity events recorded.
        </p>
      ) : (
        <>
          <dl
            aria-label="Integrity event counts"
            className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4"
          >
            {counts.map(([t, n]) => (
              <div key={t}>
                <dt className="text-[#718589]">{INTEGRITY_LABELS[t] ?? t}</dt>
                <dd className="text-sm text-[#153237]">{n}</dd>
              </div>
            ))}
          </dl>
          <details className="text-xs">
            <summary className="cursor-pointer text-[#245858]">
              Timeline ({events.length}{" "}
              {events.length === 1 ? "event" : "events"})
            </summary>
            <ol aria-label="Integrity timeline" className="mt-2 space-y-1">
              {sorted.map((e, i) => {
                const at = time(e.at);
                return (
                  <li key={i}>
                    <time
                      dateTime={e.at}
                      className="font-mono text-[#245858]"
                    >
                      {start !== null && at !== null
                        ? offsetLabel(at - start)
                        : formatDateTime(e.at)}
                    </time>{" "}
                    {INTEGRITY_LABELS[e.type] ?? e.type}
                  </li>
                );
              })}
            </ol>
          </details>
        </>
      )}
    </section>
  );
}

/** Percentile among peers and the score against the form's industry standard. */
export function BenchmarkPanel({
  benchmark,
  score,
}: {
  benchmark: Benchmark;
  score?: number;
}) {
  const { percentile, peers, benchmarkScore, meetsBenchmark } = benchmark;
  return (
    <section aria-labelledby="benchmark" className={panel}>
      <h2 id="benchmark" className={heading}>
        Benchmark
      </h2>
      <p className="text-sm text-[#153237]">
        {percentile === null
          ? "No other scored attempts to compare with yet."
          : `${ordinal(percentile)} percentile among ${peers} ${peers === 1 ? "peer" : "peers"}`}
      </p>
      <p className="flex flex-wrap items-center gap-2 text-sm text-[#153237]">
        Score {typeof score === "number" ? Math.round(score) : "—"} vs industry
        standard {benchmarkScore}
        <Badge tone={meetsBenchmark ? "good" : "warn"}>
          {meetsBenchmark ? "Meets standard" : "Below standard"}
        </Badge>
      </p>
    </section>
  );
}

/** Per-criterion marks for a case-study / practical answer. */
export function RubricResultView({
  question,
  result,
}: {
  question: FormQuestion;
  result?: RubricResult;
}) {
  if (!result)
    return question.rubric?.length ? (
      <div className="rounded-md bg-[#F4F8F7] p-3 text-xs text-[#718589]">
        Not marked yet — rubric:{" "}
        {question.rubric
          .map((c) => `${c.criterion} (${c.maxPoints})`)
          .join("; ")}
      </div>
    ) : null;
  return (
    <div className="space-y-2 rounded-md bg-[#F4F8F7] p-3 text-xs">
      <p className="font-medium text-[#153237]">
        Rubric score: {result.total_awarded}/{result.total_max}
      </p>
      <table className="w-full border-collapse">
        <thead>
          <tr className="text-left text-[#718589]">
            <th className="border-b p-1 font-normal">Criterion</th>
            <th className="border-b p-1 font-normal">Points</th>
            <th className="border-b p-1 font-normal">Rationale</th>
          </tr>
        </thead>
        <tbody>
          {result.criteria.map((c, i) => (
            <tr key={i} className="align-top">
              <td className="border-b p-1">{c.criterion}</td>
              <td className="border-b p-1 whitespace-nowrap">
                {c.awarded}/{c.max_points}
              </td>
              <td className="border-b p-1 text-[#354440]">{c.rationale}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {result.feedback && (
        <p className="text-[#354440]">
          <span className="font-medium">Feedback:</span> {result.feedback}
        </p>
      )}
    </div>
  );
}

/** AI / key verdicts on the choice questions. */
export function ChoiceResults({ results }: { results: QuestionResult[] }) {
  if (!results.length) return null;
  return (
    <div className="space-y-1">
      <h3 className="text-xs font-medium text-[#153237]">Choice questions</h3>
      <ul className="space-y-1 text-xs text-[#354440]">
        {results.map((r, i) => (
          <li key={i} className="flex flex-wrap items-center gap-2">
            <Badge tone={r.is_correct ? "good" : "bad"}>
              {r.is_correct ? "Correct" : "Incorrect"}
            </Badge>
            <span>
              {r.question} — answered “{r.selected_option}”
              {r.is_correct ? "" : `, expected “${r.correct_option}”`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
