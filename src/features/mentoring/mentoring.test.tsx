import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as api from "@/lib/api";
import MentoringAdmin, { localToIso, toLocalInput } from "./MentoringAdmin";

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

const open = {
  _id: "s1",
  mentorName: "Dana",
  startsAt: "2030-01-20T15:00:00.000Z",
  durationMinutes: 45,
  status: "open",
};
const booked = {
  _id: "s2",
  mentorName: "Lee",
  startsAt: "2030-01-21T15:00:00.000Z",
  durationMinutes: 30,
  status: "booked",
  bookedBy: { firstName: "Ada", lastName: "L", email: "ada@x.com" },
};

function mockApi(
  custom: (path: string, o?: { method?: string }) => unknown = () => undefined,
) {
  apiRequest.mockImplementation((async (
    path: string,
    o?: { method?: string },
  ) => {
    const r = custom(path, o);
    if (r !== undefined) return r;
    if (path === "/mentoring/admin" && !o?.method)
      return { data: [open, booked] };
    return { data: {} };
  }) as never);
}

beforeEach(() => jest.clearAllMocks());

test("local time helpers round-trip through ISO", () => {
  const local = "2030-03-05T09:30";
  expect(localToIso(local)).toBe(new Date(2030, 2, 5, 9, 30).toISOString());
  expect(toLocalInput(localToIso(local))).toBe(local);
});

test("shows the booked learner and filters by status", async () => {
  mockApi();
  wrap(<MentoringAdmin />);
  expect(await screen.findByText("Ada L")).toBeInTheDocument();
  expect(screen.getByText("ada@x.com")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("tab", { name: "booked" }));
  await waitFor(() =>
    expect(apiRequest).toHaveBeenLastCalledWith("/mentoring/admin", {
      query: { status: "booked" },
    }),
  );
});

test("creates a session converting local time to ISO and shows 409/400 messages", async () => {
  let fail: string | null = "This overlaps another session you have booked";
  mockApi((path, o) => {
    if (path === "/mentoring/admin" && o?.method === "POST" && fail)
      throw new api.ApiError(fail, 409);
    return undefined;
  });
  wrap(<MentoringAdmin />);
  fireEvent.click(await screen.findByRole("button", { name: /New session/ }));
  const save = await screen.findByRole("button", { name: "Save session" });
  expect(save).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Mentor name"), {
    target: { value: "Dana" },
  });
  fireEvent.change(screen.getByLabelText(/Starts at/), {
    target: { value: "2030-03-05T09:30" },
  });
  fireEvent.change(screen.getByLabelText("Topic"), {
    target: { value: "Close" },
  });
  fireEvent.change(screen.getByLabelText(/Meeting link/), {
    target: { value: "http://nope" },
  });
  expect(save).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/Meeting link/), {
    target: { value: "https://meet.example.com/x" },
  });
  fireEvent.click(save);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "This overlaps another session you have booked",
  );
  expect(apiRequest).toHaveBeenCalledWith("/mentoring/admin", {
    method: "POST",
    body: {
      mentorName: "Dana",
      startsAt: new Date(2030, 2, 5, 9, 30).toISOString(),
      durationMinutes: 45,
      topic: "Close",
      meetingLink: "https://meet.example.com/x",
    },
  });
  fail = null;
  fireEvent.click(screen.getByRole("button", { name: "Save session" }));
  await waitFor(() =>
    expect(screen.queryByRole("button", { name: "Save session" })).toBeNull(),
  );
});

test("a booked session's time is locked when editing", async () => {
  mockApi();
  wrap(<MentoringAdmin />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Edit session with Lee" }),
  );
  expect(await screen.findByLabelText(/Starts at/)).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Topic"), {
    target: { value: "New topic" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save session" }));
  await waitFor(() =>
    expect(apiRequest).toHaveBeenCalledWith("/mentoring/admin/s2", {
      method: "PATCH",
      body: { mentorName: "Lee", topic: "New topic", meetingLink: "" },
    }),
  );
});

test("cancelling a booked session warns the learner is notified and sends notes", async () => {
  mockApi();
  wrap(<MentoringAdmin />);
  await screen.findByText("Ada L");
  fireEvent.click(screen.getAllByRole("button", { name: "Cancel" })[1]);
  expect(
    await screen.findByText(
      /Ada L\. They will be notified that it was cancelled/,
    ),
  ).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/Reason/), {
    target: { value: "Mentor ill" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Cancel session" }));
  await waitFor(() =>
    expect(apiRequest).toHaveBeenCalledWith("/mentoring/admin/s2/cancel", {
      method: "POST",
      body: { notes: "Mentor ill" },
    }),
  );
});

test("completes a booked session and deletes an open slot", async () => {
  mockApi();
  wrap(<MentoringAdmin />);
  await screen.findByText("Ada L");
  fireEvent.click(screen.getByRole("button", { name: "Complete" }));
  fireEvent.change(screen.getByLabelText(/Notes/), {
    target: { value: "Went well" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Mark completed" }));
  await waitFor(() =>
    expect(apiRequest).toHaveBeenCalledWith("/mentoring/admin/s2/complete", {
      method: "POST",
      body: { notes: "Went well" },
    }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("button", { name: "Mark completed" })).toBeNull(),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Delete slot with Dana" }),
  );
  fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
  await waitFor(() =>
    expect(apiRequest).toHaveBeenCalledWith("/mentoring/admin/s1", {
      method: "DELETE",
    }),
  );
});
