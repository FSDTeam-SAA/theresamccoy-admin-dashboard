"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { SubmissionBadge } from "./SubmissionList";
import {
  useEvaluateWithAi,
  useReviewSubmission,
  useSubmission,
  type Answer,
  type FormQuestion,
  type SubmissionDetail as Detail,
} from "./api";

const show = (v: unknown) =>
  v === null || v === undefined || v === ""
    ? "—"
    : Array.isArray(v)
      ? v.join(", ")
      : String(v);

function AnswerView({
  question,
  answer,
}: {
  question: FormQuestion;
  answer?: Answer;
}) {
  if (!answer) return <p className="text-[#829498]">No answer</p>;
  if (question.type === "sub_question")
    return (
      <ul className="space-y-1">
        {(question.subQuestions ?? []).map((s) => (
          <li key={s._id}>
            <span className="text-[#718589]">
              {s.label}. {s.question}
            </span>
            <br />
            {show(
              answer.subAnswers?.find((a) => String(a.subQuestionId) === s._id)
                ?.value,
            )}
          </li>
        ))}
      </ul>
    );
  if (question.type === "table")
    return (
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr>
              <th className="border-b p-1 text-left" />
              {(question.columns ?? []).map((c) => (
                <th key={c.key} className="border-b p-1 text-left">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(question.rows ?? []).map((row) => {
              const given = answer.tableAnswers?.find(
                (r) => String(r.rowId) === row._id,
              );
              return (
                <tr key={row._id}>
                  <th
                    scope="row"
                    className="border-b p-1 text-left font-normal"
                  >
                    {row.label}
                  </th>
                  {(question.columns ?? []).map((c) => (
                    <td key={c.key} className="border-b p-1">
                      {show(
                        given?.cells.find((x) => x.columnKey === c.key)?.value,
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  return <p className="whitespace-pre-wrap">{show(answer.value)}</p>;
}

function AiResult({ result }: { result?: Record<string, unknown> | null }) {
  if (!result) return null;
  const scores = result.scores as Record<string, unknown> | undefined;
  const highlights = result.skills_assessment_highlights as
    unknown[] | undefined;
  if (!scores && !highlights) return null;
  return (
    <section
      aria-labelledby="ai-result"
      className="space-y-2 rounded-lg border border-[#E3EAE7] bg-white p-4"
    >
      <h2 id="ai-result" className="text-sm font-semibold text-[#153237]">
        AI evaluation
      </h2>
      {scores && (
        <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
          {Object.entries(scores).map(([k, v]) => (
            <div key={k}>
              <dt className="text-[#718589]">{k.replace(/_/g, " ")}</dt>
              <dd className="text-sm text-[#153237]">
                {typeof v === "number" ? Math.round(v) : show(v)}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {highlights?.length ? (
        <ul className="list-disc pl-5 text-xs text-[#354440]">
          {highlights.map((h, i) => (
            <li key={i}>{typeof h === "string" ? h : JSON.stringify(h)}</li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function ReviewPanel({ id, submission }: { id: string; submission: Detail }) {
  const review = useReviewSubmission(id);
  const evaluate = useEvaluateWithAi(id);
  const [score, setScore] = useState(
    submission.score ? String(Math.round(submission.score)) : "",
  );
  const [note, setNote] = useState(submission.adminNote ?? "");
  const draft = submission.status === "draft";

  const submit = async (status: "reviewed" | "approved" | "rejected") => {
    const n = score.trim() === "" ? undefined : Number(score);
    if (n !== undefined && (Number.isNaN(n) || n < 0 || n > 100))
      return void toast.error("Score must be between 0 and 100");
    try {
      await review.mutateAsync({
        status,
        score: n,
        adminNote: note.trim() || undefined,
      });
      toast.success(`Marked as ${status}`);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  const rerun = async () => {
    try {
      await evaluate.mutateAsync();
      toast.success("AI evaluation updated");
    } catch (e) {
      toast.error(
        errorMessage(
          e,
          "The AI service is unavailable. Try again in a few minutes.",
        ),
      );
    }
  };

  return (
    <section
      aria-labelledby="review-panel"
      className="space-y-4 rounded-lg border border-[#E3EAE7] bg-white p-4"
    >
      <h2 id="review-panel" className="text-sm font-semibold text-[#153237]">
        Review
      </h2>
      {draft ? (
        <p className="text-sm text-[#718589]">
          This is still a draft — the candidate hasn’t submitted it.
        </p>
      ) : (
        <>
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
            Note to the team
            <textarea
              value={note}
              maxLength={2000}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              className="mt-1 w-full rounded-md border border-[#CDDCDA] p-2 text-sm"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={review.isPending}
              onClick={() => void submit("approved")}
              className="cursor-pointer bg-[#003B3B] text-white hover:bg-[#00504D]"
            >
              Approve
            </Button>
            <Button
              disabled={review.isPending}
              variant="outline"
              onClick={() => void submit("reviewed")}
              className="cursor-pointer"
            >
              Mark reviewed
            </Button>
            <Button
              disabled={review.isPending}
              variant="outline"
              onClick={() => void submit("rejected")}
              className="cursor-pointer border-red-300 text-red-600"
            >
              Reject
            </Button>
            <Button
              disabled={evaluate.isPending}
              variant="ghost"
              onClick={() => void rerun()}
              className="cursor-pointer underline"
            >
              {evaluate.isPending ? "Evaluating…" : "Re-run AI evaluation"}
            </Button>
          </div>
          <p className="text-xs text-[#718589]">
            Approving unlocks the candidate’s next assessment.
          </p>
        </>
      )}
    </section>
  );
}

/** One assessment submission: answers, AI result and the review decision. */
export default function SubmissionDetail({ id }: { id: string }) {
  const { data, isLoading, error } = useSubmission(id);
  if (isLoading)
    return <p className="text-sm text-[#718589]">Loading submission…</p>;
  if (error || !data)
    return (
      <p role="alert" className="text-sm text-red-600">
        {errorMessage(error, "We couldn't load this submission.")}
      </p>
    );

  const answers = new Map(data.answers.map((a) => [String(a.questionId), a]));
  const name =
    data.candidateName ||
    [data.userId?.firstName, data.userId?.lastName].filter(Boolean).join(" ") ||
    "Unknown";

  return (
    <div className="space-y-5">
      <Link href="/applications" className="text-sm text-[#245858] underline">
        ← Back to submissions
      </Link>
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E3EAE7] bg-white p-4">
        <div>
          <h1 className="text-lg font-semibold text-[#153237]">{name}</h1>
          <p className="text-xs text-[#718589]">
            {data.userId?.email} · {data.formId?.title ?? "Assessment"} ·
            submitted {formatDate(data.submittedAt ?? undefined)}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm">
            AI score:{" "}
            <strong>
              {typeof data.score === "number" && data.status !== "draft"
                ? Math.round(data.score)
                : "—"}
            </strong>
          </span>
          <SubmissionBadge status={data.status} />
        </div>
      </header>

      <ReviewPanel
        key={`${data.status}-${data.score}`}
        id={id}
        submission={data}
      />
      <AiResult result={data.calculationResult} />

      {data.formId?.sections.map((section) => (
        <section key={section._id} className="space-y-3">
          <h2 className="text-base font-medium text-[#153237]">
            {section.title}
          </h2>
          {section.questions.map((q) => (
            <article
              key={q._id}
              className="space-y-2 rounded-lg border border-[#E3EAE7] bg-white p-4 text-sm"
            >
              <p className="font-medium text-[#153237]">
                <span className="text-[#245858]">{q.number}</span> {q.title}
              </p>
              <AnswerView question={q} answer={answers.get(q._id)} />
            </article>
          ))}
        </section>
      ))}
    </div>
  );
}
