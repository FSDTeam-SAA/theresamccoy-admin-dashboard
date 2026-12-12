import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as api from "@/lib/api";
import SupportInbox from "@/features/support/SupportInbox";
import InquiryList from "./InquiryList";
import PaymentList from "./PaymentList";
import PlanList from "./PlanList";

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
        features: ["Priority matching", "Analytics"],
      },
    }),
  );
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
