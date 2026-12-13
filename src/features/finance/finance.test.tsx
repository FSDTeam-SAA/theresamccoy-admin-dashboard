import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as api from "@/lib/api";
import SupportInbox from "@/features/support/SupportInbox";
import InquiryList from "./InquiryList";
import PaymentList from "./PaymentList";
import PlanList from "./PlanList";
import ActiveSubscribers from "./ActiveSubscribers";
import FeeLedger, { feeTotals, nextDay } from "./FeeLedger";

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));
jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  apiRequest: jest.fn(),
  downloadFile: jest.fn(),
}));
const apiRequest = jest.mocked(api.apiRequest);
const downloadFile = jest.mocked(api.downloadFile);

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

beforeEach(() => {
  jest.clearAllMocks();
  Element.prototype.scrollIntoView = jest.fn();
});

test("payments show who paid, for which plan, and filter by status", async () => {
  apiRequest.mockResolvedValue({
    data: [
      {
        _id: "p1",
        amount: 49,
        status: "completed",
        paymentType: "subscription",
        createdAt: "2026-12-01T00:00:00.000Z",
        user: { firstName: "Ada", lastName: "L", email: "ada@x.com" },
        subscribe: { planName: "Pro" },
      },
    ],
    meta: { total: 1 },
  } as never);
  wrap(<PaymentList />);
  expect(await screen.findByText("Ada L")).toBeInTheDocument();
  expect(screen.getByText("Pro")).toBeInTheDocument();
  expect(screen.getByText("$49.00")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("tab", { name: "failed" }));
  await waitFor(() =>
    expect(apiRequest).toHaveBeenLastCalledWith("/payment", {
      query: expect.objectContaining({ status: "failed" }),
    }),
  );
});

test("plans can be created", async () => {
  apiRequest.mockImplementation((async (_p: string, o?: { method?: string }) =>
    o?.method === "POST" ? { data: {} } : { data: [] }) as never);
  wrap(<PlanList />);
  fireEvent.click(await screen.findByRole("button", { name: /New plan/ }));
  const save = await screen.findByRole("button", { name: "Save plan" });
  expect(save).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Plan name"), {
    target: { value: "Pro" },
  });
  fireEvent.change(screen.getByLabelText("Price (USD)"), {
    target: { value: "49" },
  });
  fireEvent.change(screen.getByLabelText(/Features/), {
    target: { value: "Priority matching\n\nAnalytics" },
  });
  fireEvent.click(save);
  await waitFor(() =>
    expect(apiRequest).toHaveBeenCalledWith("/subscribe", {
      method: "POST",
      body: {
        planName: "Pro",
        price: 49,
        durationDays: 0,
        features: ["Priority matching", "Analytics"],
      },
    }),
  );
});

test("plan form sends durationDays and the list shows it", async () => {
  apiRequest.mockImplementation((async (_p: string, o?: { method?: string }) =>
    o?.method === "POST"
      ? { data: {} }
      : {
          data: [
            { _id: "p1", planName: "Annual", price: 99, durationDays: 365 },
            { _id: "p2", planName: "Once", price: 10, durationDays: 0 },
          ],
        }) as never);
  wrap(<PlanList />);
  expect(await screen.findByText("365 days")).toBeInTheDocument();
  expect(screen.getByText("One-off, never lapses")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /New plan/ }));
  fireEvent.change(await screen.findByLabelText("Plan name"), {
    target: { value: "Quarterly" },
  });
  fireEvent.change(screen.getByLabelText("Price (USD)"), {
    target: { value: "30" },
  });
  fireEvent.change(screen.getByLabelText("Duration in days, 0 = one-off"), {
    target: { value: "90" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save plan" }));
  await waitFor(() =>
    expect(apiRequest).toHaveBeenCalledWith("/subscribe", {
      method: "POST",
      body: {
        planName: "Quarterly",
        price: 30,
        durationDays: 90,
        features: [],
      },
    }),
  );
});

test("active subscribers show Never for plans without an expiry", async () => {
  apiRequest.mockResolvedValue({
    data: [
      {
        _id: "a1",
        amount: 99,
        createdAt: "2026-12-01T00:00:00.000Z",
        expiresAt: "2027-06-01T00:00:00.000Z",
        user: {
          firstName: "Ada",
          lastName: "L",
          email: "ada@x.com",
          role: "bookkeeper",
        },
        subscribe: { planName: "Annual", durationDays: 365 },
      },
      {
        _id: "a2",
        amount: 10,
        createdAt: "2026-12-01T00:00:00.000Z",
        user: { firstName: "Bo", email: "bo@x.com", role: "business" },
        subscribe: { planName: "Once", durationDays: 0 },
      },
    ],
  } as never);
  wrap(<ActiveSubscribers />);
  expect(await screen.findByText("ada@x.com")).toBeInTheDocument();
  expect(apiRequest).toHaveBeenCalledWith("/payment/active");
  expect(screen.getByText("Annual")).toBeInTheDocument();
  expect(screen.getByText("bookkeeper")).toBeInTheDocument();
  expect(screen.getByText("Never")).toBeInTheDocument();
  expect(screen.getByText("bo@x.com").closest("tr")).toHaveTextContent("Never");
});

describe("FeeLedger", () => {
  const row = (over: Record<string, unknown>) => ({
    engagementId: "e",
    project: "P",
    business: "B",
    bookkeeper: "K",
    status: "active",
    paymentStatus: "paid",
    projectValue: 1000,
    platformFee: 100,
    feePercent: 10,
    signedAt: "2026-11-01T00:00:00.000Z",
    paidAt: "2026-11-02T00:00:00.000Z",
    refundedFee: 0,
    ...over,
  });
  const rows = [
    row({ engagementId: "e1", project: "Alpha" }),
    row({ engagementId: "e2", project: "Beta", platformFee: 50.5 }),
    row({
      engagementId: "e3",
      project: "Gamma",
      paymentStatus: "refunded",
      platformFee: 80,
      refundedFee: 80,
    }),
    row({
      engagementId: "e4",
      project: "Delta",
      paymentStatus: "unpaid",
      platformFee: 20,
      paidAt: null,
    }),
  ];

  it("computes totals", () => {
    expect(feeTotals(rows as never)).toEqual({
      collected: 150.5,
      refunded: 80,
      unpaid: 20,
      count: 4,
    });
    expect(nextDay("2026-12-31")).toBe("2027-01-01");
  });

  it("filters through the API, shows totals and downloads the same filtered CSV", async () => {
    apiRequest.mockResolvedValue({ data: rows } as never);
    downloadFile.mockResolvedValue(undefined);
    wrap(<FeeLedger />);
    expect(await screen.findByText("Alpha")).toBeInTheDocument();
    expect(apiRequest).toHaveBeenCalledWith("/analytics/fees", { query: {} });
    const card = (label: string) =>
      screen.getByText(label, { selector: "dt" }).closest("div") as HTMLElement;
    expect(card("Fees collected")).toHaveTextContent("$150.50");
    expect(card("Refunded")).toHaveTextContent("$80.00");
    expect(card("Unpaid")).toHaveTextContent("$20.00");
    expect(card("Engagements")).toHaveTextContent("4");
    expect(screen.getAllByText("10%").length).toBe(4);

    fireEvent.change(screen.getByLabelText("Signed from"), {
      target: { value: "2026-11-01" },
    });
    fireEvent.change(screen.getByLabelText("Signed to"), {
      target: { value: "2026-11-30" },
    });
    fireEvent.change(screen.getByLabelText("Payment status"), {
      target: { value: "paid" },
    });
    await waitFor(() =>
      expect(apiRequest).toHaveBeenLastCalledWith("/analytics/fees", {
        query: { from: "2026-11-01", to: "2026-12-01", paymentStatus: "paid" },
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: /Download CSV/ }));
    await waitFor(() =>
      expect(downloadFile).toHaveBeenCalledWith(
        "/analytics/fees",
        "fees-report.csv",
        {
          format: "csv",
          from: "2026-11-01",
          to: "2026-12-01",
          paymentStatus: "paid",
        },
      ),
    );
  });
});

test("inquiries list the message and link the sender's email", async () => {
  apiRequest.mockResolvedValue({
    data: [
      {
        _id: "c1",
        fullName: "Sam",
        email: "sam@x.com",
        message: "Do you serve Canada?",
        createdAt: "2026-12-01T00:00:00.000Z",
      },
    ],
    meta: { total: 1 },
  } as never);
  wrap(<InquiryList />);
  expect(await screen.findByText("Do you serve Canada?")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "sam@x.com" })).toHaveAttribute(
    "href",
    "mailto:sam@x.com",
  );
});

describe("SupportInbox", () => {
  const thread = {
    _id: "u1",
    unreadCount: 2,
    lastMessage: {
      text: "Help me",
      createdAt: "2026-12-01T00:00:00.000Z",
      fromAdmin: false,
    },
    user: {
      firstName: "Ada",
      lastName: "L",
      email: "ada@x.com",
      role: "bookkeeper",
    },
  };

  it("opens a conversation, marks it read and sends a reply", async () => {
    apiRequest.mockImplementation((async (
      path: string,
      o?: { method?: string },
    ) => {
      if (path === "/support/admin/inbox") return { data: [thread] };
      if (path === "/support/admin/u1" && !o?.method)
        return {
          data: [
            {
              _id: "m1",
              text: "Help me",
              fromAdmin: false,
              createdAt: "2026-12-01T00:00:00.000Z",
            },
          ],
        };
      return { data: {} };
    }) as never);
    wrap(<SupportInbox />);
    expect(await screen.findByText("2 new")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Ada L/ }));
    const log = await screen.findByRole("log", {
      name: "Conversation with Ada L",
    });
    await waitFor(() => expect(log).toHaveTextContent("Help me"));
    await waitFor(() =>
      expect(apiRequest).toHaveBeenCalledWith("/support/admin/u1/read", {
        method: "PATCH",
        body: { through: "m1" },
      }),
    );
    fireEvent.change(screen.getByLabelText("Reply"), {
      target: { value: "On it" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() =>
      expect(apiRequest).toHaveBeenCalledWith("/support/admin/u1", {
        method: "POST",
        body: { text: "On it" },
      }),
    );
  });

  it("shows an empty state", async () => {
    apiRequest.mockResolvedValue({ data: [] } as never);
    wrap(<SupportInbox />);
    expect(
      await screen.findByText("No support conversations yet."),
    ).toBeInTheDocument();
  });
});
