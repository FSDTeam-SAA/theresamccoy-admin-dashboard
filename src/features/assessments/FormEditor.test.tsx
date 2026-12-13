import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as api from "@/lib/api";
import FormEditor from "./FormEditor";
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

const change = (el: HTMLElement, value: string) =>
  fireEvent.change(el, { target: { value } });

const serverForm = {
  _id: "f1",
  title: "Core",
  status: "draft",
  durationMinutes: 60,
  timed: true,
  benchmarkScore: 75,
  sections: [
    {
      _id: "sec1",
      sectionNumber: 1,
      title: "Basics",
      questions: [
        {
          _id: "q1",
          number: "1A",
          title: "Which side increases a liability?",
          type: "radio",
          options: [
            { _id: "o1", label: "Debit", value: "debit" },
            { _id: "o2", label: "Credit", value: "credit" },
          ],
          // Keys may be stored as a label; the editor normalises to the value.
          correctOption: "Credit",
          points: 2,
          rubric: [],
        },
        {
          _id: "q2",
          number: "1B",
          title: "Month-end close",
          description: "A client's bank feed is missing two weeks.",
          type: "case_study",
          options: [],
          correctOption: null,
          points: 1,
          rubric: [
            { _id: "r1", criterion: "Spots the gap", maxPoints: 4 },
            { _id: "r2", criterion: "Proposes a fix", maxPoints: 6 },
          ],
        },
        {
          _id: "q3",
          number: "1C",
          title: "Quick checks",
          type: "sub_question",
          subQuestions: [
            {
              _id: "s1",
              label: "a",
              question: "Is rent an expense?",
              type: "select",
              options: [
                { label: "Yes", value: "yes" },
                { label: "No", value: "no" },
              ],
              correctOption: "yes",
            },
          ],
        },
      ],
    },
  ],
};

function mockApi() {
  apiRequest.mockImplementation((async (
    path: string,
    options?: { method?: string },
  ) => {
    if (options?.method) return { data: {} };
    if (path === "/admin/application-forms") return { data: [] };
    return { data: serverForm };
  }) as never);
}

const sentBody = (method: string) => {
  const call = apiRequest.mock.calls.find(
    ([, o]) => (o as { method?: string } | undefined)?.method === method,
  );
  return (call?.[1] as { body: ReturnType<typeof toPayload> } | undefined)
    ?.body as ReturnType<typeof toPayload>;
};

beforeEach(() => {
  apiRequest.mockReset();
  mockApi();
});

describe("assessment builder — scoring", () => {
  it("creates a timed form with an answer key, points and a rubric", async () => {
    wrap(<FormEditor />);
    change(screen.getByLabelText("Title"), "Core skills");
    fireEvent.click(screen.getByLabelText("Enforce time limit"));
    expect(screen.getByText(/Enforced by the server/)).toBeInTheDocument();
    change(screen.getByLabelText("Industry standard score"), "80");
    change(screen.getByLabelText("Section 1 title"), "Basics");

    change(screen.getByLabelText("Question"), "Which side increases a liability?");
    change(screen.getByLabelText("Type"), "radio");
    fireEvent.click(screen.getByText("+ Add option"));
    fireEvent.click(screen.getByText("+ Add option"));
    change(screen.getByLabelText("Option 1"), "Debit");
    change(screen.getByLabelText("Option 2"), "Credit");
    change(screen.getByLabelText("Answer key"), "credit");
    change(screen.getByLabelText("Points"), "3");

    fireEvent.click(screen.getByRole("button", { name: /Add question/ }));
    change(screen.getAllByLabelText("Question")[1], "Month-end close");
    change(screen.getAllByLabelText("Type")[1], "case_study");
    change(
      screen.getByLabelText(/Scenario/),
      "A client's bank feed is missing two weeks.",
    );
    fireEvent.click(screen.getByText("+ Add criterion"));
    fireEvent.click(screen.getByText("+ Add criterion"));
    change(screen.getByLabelText("Criterion 1"), "Spots the gap");
    change(screen.getByLabelText("Criterion 1 max points"), "4");
    change(screen.getByLabelText("Criterion 2"), "Proposes a fix");
    expect(screen.getByText("Total: 9 points")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Create assessment" }));
    await waitFor(() => expect(sentBody("POST")).toBeDefined());
    const body = sentBody("POST");
    expect(apiRequest).toHaveBeenCalledWith(
      "/admin/application-forms",
      expect.objectContaining({ method: "POST" }),
    );
    expect(body).toMatchObject({ timed: true, benchmarkScore: 80 });
    const [choice, written] = body.sections[0].questions;
    expect(choice).toMatchObject({
      type: "radio",
      correctOption: "credit",
      points: 3,
    });
    expect(choice.rubric).toBeUndefined();
    expect(written).toMatchObject({
      type: "case_study",
      description: "A client's bank feed is missing two weeks.",
      rubric: [
        { criterion: "Spots the gap", maxPoints: 4 },
        { criterion: "Proposes a fix", maxPoints: 5 },
      ],
    });
    expect(written.correctOption).toBeUndefined();
    expect(written.points).toBeUndefined();
  });

  it("blocks saving a case study without a rubric", async () => {
    wrap(<FormEditor />);
    change(screen.getByLabelText("Title"), "Core");
    change(screen.getByLabelText("Section 1 title"), "Basics");
    change(screen.getByLabelText("Question"), "Month-end close");
    change(screen.getByLabelText("Type"), "practical");
    fireEvent.click(screen.getByRole("button", { name: "Create assessment" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /at least one rubric criterion/,
    );
    fireEvent.click(screen.getByText("+ Add criterion"));
    fireEvent.click(screen.getByRole("button", { name: "Create assessment" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /describe rubric criterion 1/,
    );
    expect(sentBody("POST")).toBeUndefined();
  });

  it("clears the answer key when its option is removed or renamed", () => {
    wrap(<FormEditor />);
    change(screen.getByLabelText("Type"), "select");
    fireEvent.click(screen.getByText("+ Add option"));
    fireEvent.click(screen.getByText("+ Add option"));
    change(screen.getByLabelText("Option 1"), "Debit");
    change(screen.getByLabelText("Option 2"), "Credit");
    const key = screen.getByLabelText("Answer key") as HTMLSelectElement;

    change(key, "credit");
    expect(key.value).toBe("credit");
    fireEvent.click(screen.getByLabelText("Remove option 2"));
    expect(key.value).toBe("");

    change(key, "debit");
    expect(key.value).toBe("debit");
    change(screen.getByLabelText("Option 1"), "Debits");
    expect(key.value).toBe("");
  });

  it("shows the server's 400 message when saving fails", async () => {
    apiRequest.mockImplementation((async (
      path: string,
      options?: { method?: string },
    ) => {
      if (options?.method)
        throw new api.ApiError(
          '"Pick": the answer key must be one of its options',
          400,
        );
      return { data: [] };
    }) as never);
    wrap(<FormEditor />);
    change(screen.getByLabelText("Title"), "Core");
    change(screen.getByLabelText("Section 1 title"), "Basics");
    change(screen.getByLabelText("Question"), "Pick");
    fireEvent.click(screen.getByRole("button", { name: "Create assessment" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "the answer key must be one of its options",
    );
  });

  it("round-trips keys, points, rubric, timer and benchmark on update", async () => {
    wrap(<FormEditor id="f1" />);
    const key = (await screen.findByLabelText("Answer key")) as HTMLSelectElement;
    expect(key.value).toBe("credit");
    expect(screen.getByLabelText("Enforce time limit")).toBeChecked();
    expect(screen.getByLabelText("Industry standard score")).toHaveValue(75);
    expect(
      screen.getByLabelText("Sub-question 1 answer key") as HTMLSelectElement,
    ).toHaveValue("yes");

    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(sentBody("PATCH")).toBeDefined());
    expect(apiRequest).toHaveBeenCalledWith(
      "/admin/application-forms/f1",
      expect.objectContaining({ method: "PATCH" }),
    );
    const body = sentBody("PATCH");
    expect(JSON.stringify(body)).not.toContain("_id");
    expect(body).toMatchObject({
      durationMinutes: 60,
      timed: true,
      benchmarkScore: 75,
    });
    const [choice, written, subs] = body.sections[0].questions;
    expect(choice).toMatchObject({ correctOption: "credit", points: 2 });
    expect(written.rubric).toEqual([
      { criterion: "Spots the gap", maxPoints: 4 },
      { criterion: "Proposes a fix", maxPoints: 6 },
    ]);
    expect(subs.subQuestions?.[0]).toMatchObject({ correctOption: "yes" });
  });
});

describe("assessment draft helpers — scoring rules", () => {
  const base = () => {
    const form = emptyForm();
    form.title = "Core";
    form.sections[0].title = "S";
    form.sections[0].questions = [
      {
        ...emptyQuestion("1A"),
        title: "Pick",
        type: "radio",
        options: [
          { label: "A", value: "a" },
          { label: "B", value: "b" },
        ],
      },
    ];
    return form;
  };

  it("rejects a key that isn't an option and out-of-range values", () => {
    const form = base();
    form.sections[0].questions[0].correctOption = "z";
    expect(validate(form)).toMatch(/answer key must be one of its options/);
    form.sections[0].questions[0].correctOption = "a";
    form.sections[0].questions[0].points = 101;
    expect(validate(form)).toMatch(/points must be between 0 and 100/);
    form.sections[0].questions[0].points = 1;
    form.benchmarkScore = 120;
    expect(validate(form)).toMatch(/Industry standard score/);
  });

  it("limits rubric criteria and their points", () => {
    const form = base();
    const q = form.sections[0].questions[0];
    q.type = "case_study";
    q.rubric = [{ criterion: "x".repeat(301), maxPoints: 5 }];
    expect(validate(form)).toMatch(/longer than 300/);
    q.rubric = [{ criterion: "Clear", maxPoints: 0 }];
    expect(validate(form)).toMatch(/1 to 100/);
    q.rubric = Array.from({ length: 21 }, () => ({
      criterion: "c",
      maxPoints: 1,
    }));
    expect(validate(form)).toMatch(/at most 20/);
    q.rubric = [{ criterion: "Clear", maxPoints: 5 }];
    expect(validate(form)).toBeNull();
  });

  it("defaults timer and benchmark for older forms", () => {
    const draft = fromServer({ title: "Old", sections: [] });
    expect(draft).toMatchObject({ timed: false, benchmarkScore: 70 });
  });
});
