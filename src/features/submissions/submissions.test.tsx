import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import * as api from "@/lib/api";
import SubmissionDetail from "./SubmissionDetail";
import SubmissionList from "./SubmissionList";
import { durationLabel, offsetLabel } from "./AssessmentInsights";

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));
jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  apiRequest: jest.fn(),
}));
const apiRequest = jest.mocked(api.apiRequest);

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      {ui}
    </QueryClientProvider>,
  );

const start = Date.parse("2026-12-01T10:00:00.000Z");
const at = (min: number, sec = 0) =>
  new Date(start + (min * 60 + sec) * 1000).toISOString();

const detail = {
  _id: "s1",
  candidateName: "Ada",
  status: "submitted",
  score: 64,
  attempt: 2,
  startedAt: at(0),
  submittedAt: at(42),
  deadlineAt: at(45),
  autoSubmitted: true,
  scoringStatus: "pending",
  integrityFlagged: true,
  integrityEvents: [
    { type: "paste", at: at(15) },
    { type: "tab_hidden", at: at(12, 4) },
    { type: "tab_hidden", at: at(20, 30) },
  ],
  benchmark: {
    percentile: 62,
    peers: 14,
    benchmarkScore: 70,
    meetsBenchmark: false,
  },
  userId: { email: "ada@x.com" },
  calculationResult: {
    scores: { overall_score: 64, skill_areas: { ledgers: 80 } },
    question_results: [
      {
        question: "Which side increases a liability?",
        selected_option: "Debit",
        correct_option: "Credit",
        is_correct: false,
        skill_area: "ledgers",
      },
    ],
    rubric_results: [
      {
        question_id: "q2",
        criteria: [
          {
            criterion: "Spots the gap",
            awarded: 3,
            max_points: 4,
            rationale: "Noticed the missing weeks",
          },
        ],
        total_awarded: 3,
        total_max: 4,
        feedback: "Good diagnosis, thin on the fix.",
      },
    ],
    summary: { earnedPoints: 3, possiblePoints: 6 },
    ai_errors: ["choice"],
  },
  answers: [
    { questionId: "q1", value: "debit" },
    { questionId: "q2", value: "Reconnect the feed and import a CSV." },
  ],
  formId: {
    _id: "f1",
    title: "Core",
    durationMinutes: 45,
    timed: true,
    benchmarkScore: 70,
    sections: [
      {
        _id: "sec",
        title: "Basics",
        questions: [
          {
            _id: "q1",
            number: "1A",
            title: "Which side increases a liability?",
            type: "radio",
            options: [
              { label: "Debit", value: "debit" },
              { label: "Credit", value: "credit" },
            ],
            correctOption: "credit",
            points: 2,
          },
          {
            _id: "q2",
            number: "1B",
            title: "Month-end close",
            description: "The bank feed is missing two weeks.",
            type: "case_study",
            rubric: [{ criterion: "Spots the gap", maxPoints: 4 }],
          },
        ],
      },
    ],
  },
};

beforeEach(() => apiRequest.mockReset());

describe("submission review — assessment engine", () => {
  it("shows attempt, timing, auto-submit and the pending-score warning", async () => {
    apiRequest.mockResolvedValue({ data: detail } as never);
    wrap(<SubmissionDetail id="s1" />);
    expect(
      await screen.findByRole("heading", { name: "Attempt 2" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Auto-submitted — time ran out"),
    ).toBeInTheDocument();
    expect(screen.getByText("42 min")).toBeInTheDocument();
    expect(screen.getByText("45 min (enforced)")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      /Scoring is pending.*choice questions without an answer key/,
    );
    expect(
      screen.getByRole("button", { name: "Re-run AI evaluation" }),
    ).toHaveClass("bg-amber-600");
  });

  it("renders integrity counts, flag and a timeline relative to the start", async () => {
    apiRequest.mockResolvedValue({ data: detail } as never);
    wrap(<SubmissionDetail id="s1" />);
    const list = await screen.findByLabelText("Integrity event counts");
    const tab = within(list).getByText("Left the tab");
    expect(tab.nextSibling).toHaveTextContent("2");
    expect(within(list).getByText("Pasted text").nextSibling).toHaveTextContent(
      "1",
    );
    expect(screen.getAllByText("Flagged").length).toBeGreaterThan(0);
    expect(screen.getByText("Timeline (3 events)")).toBeInTheDocument();
    const items = within(screen.getByLabelText("Integrity timeline"))
      .getAllByRole("listitem")
      .map((li) => li.textContent);
    expect(items).toEqual([
      "+12:04 Left the tab",
      "+15:00 Pasted text",
      "+20:30 Left the tab",
    ]);
  });

  it("shows the benchmark, rubric marks and choice results", async () => {
    apiRequest.mockResolvedValue({ data: detail } as never);
    wrap(<SubmissionDetail id="s1" />);
    expect(
      await screen.findByText("62nd percentile among 14 peers"),
    ).toBeInTheDocument();
    expect(screen.getByText(/Score 64 vs industry standard 70/)).toBeInTheDocument();
    expect(screen.getByText("Below standard")).toBeInTheDocument();

    expect(screen.getByText("Rubric score: 3/4")).toBeInTheDocument();
    expect(screen.getByText("Noticed the missing weeks")).toBeInTheDocument();
    expect(screen.getByText("3/4")).toBeInTheDocument();
    expect(
      screen.getByText("Good diagnosis, thin on the fix."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("The bank feed is missing two weeks."),
    ).toBeInTheDocument();

    expect(screen.getByText(/answered “Debit”, expected “Credit”/)).toBeInTheDocument();
    expect(screen.getByText(/Answer key: Credit · 2 points/)).toBeInTheDocument();
    expect(screen.getByText("Earned 3 of 6 points")).toBeInTheDocument();
    // Choice answers show the option label, not the stored value.
    expect(screen.getByText("Debit")).toBeInTheDocument();
  });

  it("stays quiet for a clean, scored attempt", async () => {
    apiRequest.mockResolvedValue({
      data: {
        ...detail,
        autoSubmitted: false,
        scoringStatus: "scored",
        integrityFlagged: false,
        integrityEvents: [],
        benchmark: { ...detail.benchmark, percentile: null, peers: 0, meetsBenchmark: true },
      },
    } as never);
    wrap(<SubmissionDetail id="s1" />);
    expect(
      await screen.findByText("No integrity events recorded."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Flagged")).not.toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.queryByText(/Auto-submitted/)).not.toBeInTheDocument();
    expect(
      screen.getByText("No other scored attempts to compare with yet."),
    ).toBeInTheDocument();
    expect(screen.getByText("Meets standard")).toBeInTheDocument();
  });

  it("marks flagged and pending rows in the list", async () => {
    apiRequest.mockResolvedValue({
      data: [
        {
          _id: "s1",
          candidateName: "Ada Lovelace",
          status: "submitted",
          score: 50,
          integrityFlagged: true,
          scoringStatus: "pending",
        },
        {
          _id: "s2",
          candidateName: "Grace Hopper",
          status: "submitted",
          score: 90,
          integrityFlagged: false,
          scoringStatus: "scored",
        },
      ],
      meta: { total: 2 },
    } as never);
    wrap(<SubmissionList />);
    const row = (await screen.findByText("Ada Lovelace")).closest("tr")!;
    expect(within(row).getByText("Flagged")).toBeInTheDocument();
    expect(within(row).getByText("Pending score")).toBeInTheDocument();
    const other = screen.getByText("Grace Hopper").closest("tr")!;
    expect(within(other).queryByText("Flagged")).not.toBeInTheDocument();
    expect(within(other).queryByText("Pending score")).not.toBeInTheDocument();
  });
});

describe("time helpers", () => {
  it("formats offsets and durations", () => {
    expect(offsetLabel((12 * 60 + 4) * 1000)).toBe("+12:04");
    expect(offsetLabel((62 * 60 + 3) * 1000)).toBe("+1:02:03");
    expect(durationLabel(65 * 60000)).toBe("1 h 5 min");
    expect(durationLabel(20000)).toBe("under a minute");
  });
});
