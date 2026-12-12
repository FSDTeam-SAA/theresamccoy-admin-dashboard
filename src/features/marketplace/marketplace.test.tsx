import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as api from "@/lib/api";
import ContractForm from "./ContractForm";
import EngagementList from "./EngagementList";
import MeetingList from "./MeetingList";
import RequestList from "./RequestList";

const push = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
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

beforeEach(() => jest.clearAllMocks());

const business = { businessName: "Verde Hospitality" };
const bookkeeper = { firstName: "Ada", lastName: "Lovelace" };

describe("RequestList", () => {
  it("schedules an interview for an accepted request", async () => {
    apiRequest.mockImplementation((async (path: string) =>
      path === "/request"
        ? {
            data: [
              {
                _id: "r1",
                status: "accepted",
                projectTitle: "Cleanup",
                projectValue: 2400,
                businessId: business,
                bookkeeperId: bookkeeper,
              },
            ],
            meta: { total: 1 },
          }
        : { data: {} }) as never);
    wrap(<RequestList />);
    expect(await screen.findByText("Verde Hospitality")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Schedule interview" }));
    const submit = await screen.findByRole("button", {
      name: "Schedule and notify",
    });
    expect(submit).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Date"), {
      target: { value: "2026-12-20" },
    });
    fireEvent.change(screen.getByLabelText(/Time/), {
      target: { value: "10:00 AM" },
    });
    fireEvent.change(screen.getByLabelText("Meeting link"), {
      target: { value: "javascript:alert(1)" },
    });
    expect(submit).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Meeting link"), {
      target: { value: "https://meet.example.com/x" },
    });
    fireEvent.click(submit);
    await waitFor(() =>
      expect(apiRequest).toHaveBeenCalledWith("/meeting-schedule/r1", {
        method: "POST",
        body: {
          date: "2026-12-20",
          time: "10:00 AM",
          meetingLink: "https://meet.example.com/x",
          meetingNote: undefined,
        },
      }),
    );
  });

  it("does not offer scheduling for pending requests", async () => {
    apiRequest.mockResolvedValue({
      data: [
        {
          _id: "r2",
          status: "pending",
          businessId: business,
          bookkeeperId: bookkeeper,
        },
      ],
      meta: { total: 1 },
    } as never);
    wrap(<RequestList />);
    expect(
      await screen.findByText("Waiting for the bookkeeper"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Schedule interview" }),
    ).not.toBeInTheDocument();
  });
});

describe("MeetingList", () => {
  it("completes a scheduled interview and links completed ones to contract creation", async () => {
    apiRequest.mockImplementation((async (path: string) =>
      path === "/meeting-schedule"
        ? {
            data: [
              {
                _id: "m1",
                status: "scheduled",
                date: "2026-12-20T00:00:00.000Z",
                time: "10:00",
                meetingLink: "https://meet.example.com/x",
                requestId: { projectTitle: "A" },
                businessId: business,
                bookkeeperId: bookkeeper,
              },
              {
                _id: "m2",
                status: "completed",
                date: "2026-12-10T00:00:00.000Z",
                time: "9:00",
                meetingLink: "javascript:x",
                requestId: { projectTitle: "B" },
                businessId: business,
                bookkeeperId: bookkeeper,
              },
            ],
            meta: { total: 2 },
          }
        : { data: {} }) as never);
    wrap(<MeetingList />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Mark completed" }),
    );
    await waitFor(() =>
      expect(apiRequest).toHaveBeenCalledWith("/meeting-schedule/m1/status", {
        method: "PATCH",
        body: { status: "completed" },
      }),
    );
    expect(
      screen.getByRole("link", { name: "Create contract" }),
    ).toHaveAttribute("href", "/engagements/new?meetingId=m2");
    expect(screen.getAllByRole("link", { name: "Open" })).toHaveLength(1);
  });
});

describe("ContractForm", () => {
  const meeting = {
    _id: "m2",
    status: "completed",
    date: "2026-12-10",
    time: "9:00",
    meetingLink: "https://x.io",
    requestId: { projectTitle: "Cleanup", projectValue: 2400 },
    businessId: business,
    bookkeeperId: bookkeeper,
  };

  it("creates a contract with the interview's project prefilled and a fee preview", async () => {
    apiRequest.mockImplementation((async (path: string) =>
      path === "/engagement"
        ? { data: { _id: "e9" } }
        : { data: meeting }) as never);
    wrap(<ContractForm meetingId="m2" />);
    expect(await screen.findByDisplayValue("Cleanup")).toBeInTheDocument();
    expect(
      screen.getByText(/Platform fee \(10%\): \$240\.00/),
    ).toBeInTheDocument();
    expect(
      (screen.getByLabelText("Contract text") as HTMLTextAreaElement).value,
    ).toContain("Verde Hospitality");
    const send = screen.getByRole("button", { name: "Send contract" });
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Project details"), {
      target: { value: "Clean up the books" },
    });
    fireEvent.click(screen.getByLabelText(/have agreed to these terms/));
    fireEvent.click(send);
    await waitFor(() =>
      expect(apiRequest).toHaveBeenCalledWith(
        "/engagement",
        expect.objectContaining({
          method: "POST",
          body: expect.objectContaining({
            meetingId: "m2",
            projectTitle: "Cleanup",
            projectValue: 2400,
            businessAgreed: true,
            bookkeeperAgreed: true,
          }),
        }),
      ),
    );
    await waitFor(() => expect(push).toHaveBeenCalledWith("/engagements/e9"));
  });

  it("refuses an interview that isn't completed", async () => {
    apiRequest.mockResolvedValue({
      data: { ...meeting, status: "scheduled" },
    } as never);
    wrap(<ContractForm meetingId="m2" />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /must be marked completed/,
    );
  });
});

describe("EngagementList", () => {
  it("filters by status and completes an active project", async () => {
    apiRequest.mockImplementation((async (path: string) =>
      path === "/engagement"
        ? {
            data: [
              {
                _id: "e1",
                status: "active",
                paymentStatus: "paid",
                projectTitle: "Live",
                projectDetails: "x",
                projectValueCents: 240000,
                createdAt: "2026-12-01T00:00:00.000Z",
                businessId: { firstName: "V", lastName: "C" },
                bookkeeperId: bookkeeper,
                milestones: [
                  { _id: "a", title: "t", status: "done" },
                  { _id: "b", title: "u", status: "pending" },
                ],
              },
              {
                _id: "e2",
                status: "contacted",
                paymentStatus: "unpaid",
                projectTitle: "Waiting",
                projectDetails: "x",
                createdAt: "2026-12-02T00:00:00.000Z",
              },
            ],
          }
        : { data: {} }) as never);
    wrap(<EngagementList />);
    expect(await screen.findByText("Live")).toBeInTheDocument();
    expect(screen.getByText("1/2")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "contacted" }));
    expect(screen.queryByText("Live")).not.toBeInTheDocument();
    expect(screen.getByText("Waiting")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "active" }));
    fireEvent.click(screen.getByRole("button", { name: "Mark completed" }));
    await waitFor(() =>
      expect(apiRequest).toHaveBeenCalledWith("/engagement/e1/complete", {
        method: "PATCH",
      }),
    );
  });
});
