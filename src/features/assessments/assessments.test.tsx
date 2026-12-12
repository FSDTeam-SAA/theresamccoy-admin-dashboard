import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as api from "@/lib/api";
import SubmissionDetail from "@/features/submissions/SubmissionDetail";
import SubmissionList from "@/features/submissions/SubmissionList";
import FormList from "./FormList";
import {
  emptyForm,
  emptyQuestion,
  fromServer,
  toPayload,
  validate,
} from "./types";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));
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

describe("assessment draft helpers", () => {
  it("rejects incomplete questions with a specific message", () => {
    const form = emptyForm();
    form.title = "Core";
    form.sections[0].title = "Basics";
    expect(validate(form)).toMatch(/Question 1A needs a number and a title/);
    form.sections[0].questions[0].title = "Define accrual";
    expect(validate(form)).toBeNull();
    form.sections[0].questions[0].type = "radio";
    expect(validate(form)).toMatch(/at least two options/);
  });

  it("sends only the parts each question type uses, without ids", () => {
    const form = emptyForm();
    form.title = "Core";
    form.sections[0].title = "S";
    const q = {
      ...emptyQuestion("1A"),
      title: "Pick",
      type: "radio" as const,
      options: [
        { label: "A", value: "a" },
        { label: "B", value: "b" },
      ],
      columns: [
        {
          key: "x",
          label: "X",
          inputType: "text" as const,
          required: false,
          options: [],
        },
      ],
    };
    form.sections[0].questions = [q];
    const payload = toPayload(form);
    const sent = payload.sections[0].questions[0];
    expect(sent.options).toHaveLength(2);
    expect(sent.columns).toBeUndefined();
    expect(JSON.stringify(payload)).not.toContain("_id");
  });

  it("round-trips a server form", () => {
    const draft = fromServer({
      title: "T",
      sections: [
        {
          sectionNumber: 1,
          title: "S",
          questions: [
            {
              number: "1A",
              title: "Q",
              type: "table",
              columns: [{ key: "a", label: "A", inputType: "currency" }],
              rows: [{ label: "R", cells: [{ key: "a", value: 5 }] }],
            },
          ],
        },
      ],
    });
    expect(draft.sections[0].questions[0].rows[0].cells[0].value).toBe("5");
    expect(
      toPayload(draft).sections[0].questions[0].rows?.[0].cells[0],
    ).toEqual({ key: "a", value: "5" });
  });
});

describe("FormList", () => {
  it("lists assessments and publishes a draft", async () => {
    apiRequest.mockImplementation((async (path: string) =>
      path.endsWith("/publish")
        ? { data: {} }
        : {
            data: [
              {
                _id: "f1",
                title: "Core",
                status: "draft",
                version: 2,
                durationMinutes: 45,
                sections: [{ questions: [{}, {}] }],
              },
            ],
          }) as never);
    wrap(<FormList />);
    expect(await screen.findByText("Core")).toBeInTheDocument();
    expect(screen.getByText(/v2 · 2 questions · 45 min/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Publish" }));
    await waitFor(() =>
      expect(apiRequest).toHaveBeenCalledWith(
        "/admin/application-forms/f1/publish",
        { method: "PATCH" },
      ),
    );
  });
});

describe("Submissions", () => {
  it("shows submissions awaiting review by default", async () => {
    apiRequest.mockResolvedValue({
      data: [
        {
          _id: "s1",
          candidateName: "Ada Lovelace",
          status: "submitted",
          score: 78.4,
          submittedAt: "2026-12-01T00:00:00.000Z",
          userId: { email: "ada@x.com" },
          formId: { title: "Core" },
        },
      ],
      meta: { total: 1 },
    } as never);
    wrap(<SubmissionList />);
    expect(await screen.findByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.getByText("78")).toBeInTheDocument();
    expect(apiRequest).toHaveBeenCalledWith(
      "/admin/application-submissions",
      expect.objectContaining({
        query: expect.objectContaining({ status: "submitted" }),
      }),
    );
    expect(
      screen.getByRole("link", { name: /Review Ada Lovelace/ }),
    ).toHaveAttribute("href", "/applications/s1");
  });

  const detail = {
    _id: "s1",
    candidateName: "Ada",
    status: "submitted",
    score: 70,
    adminNote: "",
    userId: { email: "ada@x.com" },
    submittedAt: "2026-12-01T00:00:00.000Z",
    calculationResult: {
      scores: { overall_score: 70 },
      skills_assessment_highlights: ["Strong reconciliations"],
    },
    answers: [{ questionId: "q1", value: "Revenue when earned" }],
    formId: {
      _id: "f1",
      title: "Core",
      sections: [
        {
          _id: "sec",
          title: "Basics",
          questions: [
            {
              _id: "q1",
              number: "1A",
              title: "Define accrual",
              type: "textarea",
            },
          ],
        },
      ],
    },
  };

  it("approves a submission with score and note", async () => {
    apiRequest.mockImplementation((async (path: string) =>
      path.endsWith("/review") ? { data: {} } : { data: detail }) as never);
    wrap(<SubmissionDetail id="s1" />);
    expect(await screen.findByText("Revenue when earned")).toBeInTheDocument();
    expect(screen.getByText("Strong reconciliations")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Score/), {
      target: { value: "85" },
    });
    fireEvent.change(screen.getByLabelText(/Note to the team/), {
      target: { value: "Solid" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() =>
      expect(apiRequest).toHaveBeenCalledWith(
        "/admin/application-submissions/s1/review",
        {
          method: "PATCH",
          body: { status: "approved", score: 85, adminNote: "Solid" },
        },
      ),
    );
  });

  it("explains drafts can't be reviewed", async () => {
    apiRequest.mockResolvedValue({
      data: { ...detail, status: "draft" },
    } as never);
    wrap(<SubmissionDetail id="s1" />);
    expect(await screen.findByText(/hasn’t submitted it/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Approve" }),
    ).not.toBeInTheDocument();
  });
});
