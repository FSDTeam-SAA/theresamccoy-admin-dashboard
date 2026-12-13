import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as api from "@/lib/api";
import AssignmentReview from "./AssignmentReview";
import CourseEditor from "./CourseEditor";
import CourseList from "./CourseList";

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

const course = {
  _id: "c1",
  name: "Payroll",
  price: 0,
  level: "beginner",
  status: "draft",
  instructor: "Sam",
  modules: [
    {
      _id: "m1",
      name: "Basics",
      lessons: [
        {
          _id: "l1",
          name: "Intro",
          durationMinutes: 10,
          quizzes: [{ _id: "q1", question: "Debits go…", options: ["L", "R"] }],
        },
      ],
    },
  ],
};

beforeEach(() => jest.clearAllMocks());

test("course list shows structure and creates a course as multipart", async () => {
  apiRequest.mockImplementation((async (_p: string, o?: { method?: string }) =>
    o?.method === "POST" ? { data: course } : { data: [course] }) as never);
  wrap(<CourseList />);
  expect(
    await screen.findByText(/1 modules · 1 lessons · Free/),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /New course/ }));
  fireEvent.change(await screen.findByLabelText("Course name"), {
    target: { value: "Tax" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save course" }));
  await waitFor(() =>
    expect(apiRequest).toHaveBeenCalledWith(
      "/course",
      expect.objectContaining({ method: "POST" }),
    ),
  );
  const body = apiRequest.mock.calls.find(
    (c) => c[0] === "/course" && c[1]?.method === "POST",
  )?.[1]?.body as FormData;
  expect(body).toBeInstanceOf(FormData);
  expect(body.get("name")).toBe("Tax");
  expect(body.get("status")).toBe("draft");
});

test("editor adds a module and a quiz question whose answer must be one of the options", async () => {
  apiRequest.mockImplementation((async (_p: string, o?: { method?: string }) =>
    o?.method ? { data: {} } : { data: course }) as never);
  wrap(<CourseEditor id="c1" />);
  expect(await screen.findByText("Module 1: Basics")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("New module name"), {
    target: { value: "Advanced" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add module" }));
  await waitFor(() =>
    expect(apiRequest).toHaveBeenCalledWith("/course/c1/module", {
      method: "POST",
      body: { name: "Advanced" },
    }),
  );

  fireEvent.click(screen.getByRole("button", { name: "+ Add quiz question" }));
  const add = screen.getByRole("button", { name: "Add question" });
  expect(add).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Question"), {
    target: { value: "Assets =" },
  });
  fireEvent.change(screen.getByLabelText("Option 1"), {
    target: { value: "Liabilities + Equity" },
  });
  fireEvent.change(screen.getByLabelText("Option 2"), {
    target: { value: "Revenue" },
  });
  fireEvent.change(screen.getByLabelText("Correct answer"), {
    target: { value: "Liabilities + Equity" },
  });
  expect(add).toBeEnabled();
  fireEvent.click(add);
  await waitFor(() =>
    expect(apiRequest).toHaveBeenCalledWith("/course/c1/lesson/l1/quiz", {
      method: "POST",
      body: {
        question: "Assets =",
        options: ["Liabilities + Equity", "Revenue"],
        answer: "Liabilities + Equity",
      },
    }),
  );
});

test("assignment review validates the score and saves feedback", async () => {
  apiRequest.mockImplementation((async (_p: string, o?: { method?: string }) =>
    o?.method === "PATCH"
      ? { data: {} }
      : {
          data: [
            {
              _id: "a1",
              file: "https://files.x/a.docx",
              status: "submitted",
              userId: { firstName: "Ada", lastName: "L" },
              courseId: { name: "Payroll" },
              lessonId: "l1",
            },
          ],
        }) as never);
  wrap(<AssignmentReview />);
  fireEvent.click(await screen.findByRole("button", { name: "Review" }));
  const save = await screen.findByRole("button", { name: "Save review" });
  expect(save).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/Score/), {
    target: { value: "120" },
  });
  expect(save).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/Score/), { target: { value: "88" } });
  fireEvent.change(screen.getByLabelText(/Feedback/), {
    target: { value: "Nice work" },
  });
  fireEvent.click(save);
  await waitFor(() =>
    expect(apiRequest).toHaveBeenCalledWith(
      "/course/admin/assignments/a1/review",
      { method: "PATCH", body: { score: 88, feedback: "Nice work" } },
    ),
  );
});

test("course form sends validityMonths, including 0 for never expires", async () => {
  apiRequest.mockImplementation((async (_p: string, o?: { method?: string }) =>
    o?.method === "POST" ? { data: course } : { data: [course] }) as never);
  wrap(<CourseList />);
  fireEvent.click(await screen.findByRole("button", { name: /New course/ }));
  fireEvent.change(await screen.findByLabelText("Course name"), {
    target: { value: "Tax" },
  });
  const validity = screen.getByLabelText(/Certificate valid for \(months\)/);
  expect(validity).toHaveValue(0);
  fireEvent.click(screen.getByRole("button", { name: "Save course" }));
  await waitFor(() =>
    expect(apiRequest).toHaveBeenCalledWith(
      "/course",
      expect.objectContaining({ method: "POST" }),
    ),
  );
  const form = apiRequest.mock.calls.find(
    (c) => c[0] === "/course" && c[1]?.method === "POST",
  )?.[1]?.body as FormData;
  expect(form.get("validityMonths")).toBe("0");
});

test("editing a lesson keeps body, video link and resources and saves them as multipart", async () => {
  const rich = {
    ...course,
    modules: [
      {
        ...course.modules[0],
        lessons: [
          {
            ...course.modules[0].lessons[0],
            body: "## Hello\n\nText",
            videoUrl: "https://youtu.be/abc",
            resources: [{ name: "Template", url: "https://x.com/t.xlsx" }],
          },
        ],
      },
    ],
  };
  apiRequest.mockImplementation((async (_p: string, o?: { method?: string }) =>
    o?.method ? { data: {} } : { data: rich }) as never);
  wrap(<CourseEditor id="c1" />);
  fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
  expect(await screen.findByLabelText(/Lesson text/)).toHaveValue(
    "## Hello\n\nText",
  );
  expect(screen.getByLabelText(/Video link/)).toHaveValue(
    "https://youtu.be/abc",
  );
  expect(screen.getByLabelText("Resource 1 name")).toHaveValue("Template");
  expect(screen.getByLabelText("Resource 1 URL")).toHaveValue(
    "https://x.com/t.xlsx",
  );

  fireEvent.change(screen.getByLabelText("Resource 1 URL"), {
    target: { value: "http://insecure.com" },
  });
  expect(screen.getByRole("button", { name: "Save lesson" })).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Resource 1 URL"), {
    target: { value: "https://x.com/t.xlsx" },
  });
  fireEvent.click(screen.getByRole("button", { name: "+ Add download link" }));
  fireEvent.change(screen.getByLabelText("Resource 2 name"), {
    target: { value: "Checklist" },
  });
  fireEvent.change(screen.getByLabelText("Resource 2 URL"), {
    target: { value: "https://x.com/c.pdf" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save lesson" }));
  await waitFor(() =>
    expect(apiRequest).toHaveBeenCalledWith(
      "/course/c1/lesson/l1",
      expect.objectContaining({ method: "PATCH" }),
    ),
  );
  const form = apiRequest.mock.calls.find(
    (c) => c[0] === "/course/c1/lesson/l1",
  )?.[1]?.body as FormData;
  expect(form.get("body")).toBe("## Hello\n\nText");
  expect(form.get("videoUrl")).toBe("https://youtu.be/abc");
  expect(JSON.parse(String(form.get("resources")))).toEqual([
    { name: "Template", url: "https://x.com/t.xlsx" },
    { name: "Checklist", url: "https://x.com/c.pdf" },
  ]);
});

test("clearing the video link sends an empty videoUrl and server errors are shown", async () => {
  apiRequest.mockImplementation((async (
    _p: string,
    o?: { method?: string },
  ) => {
    if (o?.method)
      throw new api.ApiError(
        "Video links must be YouTube or Vimeo (https)",
        400,
      );
    return { data: course };
  }) as never);
  wrap(<CourseEditor id="c1" />);
  fireEvent.click(await screen.findByRole("button", { name: "Add lesson" }));
  fireEvent.change(await screen.findByLabelText("Lesson name"), {
    target: { value: "Video" },
  });
  fireEvent.change(screen.getByLabelText(/Video link/), {
    target: { value: "https://example.com/v" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save lesson" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Video links must be YouTube or Vimeo (https)",
  );
  const form = apiRequest.mock.calls.find((c) => c[1]?.method === "POST")?.[1]
    ?.body as FormData;
  expect(form.get("videoUrl")).toBe("https://example.com/v");
  expect(form.get("resources")).toBe("[]");
});
