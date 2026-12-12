import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import * as api from "@/lib/api";
import DashboardPage from "@/app/(dashboard)/page";

jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  apiRequest: jest.fn(),
}));
const apiRequest = jest.mocked(api.apiRequest);

beforeAll(() => {
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as never;
});

const overview = {
  users: {
    total: 120,
    active: 100,
    suspended: 2,
    bookkeepers: 60,
    businesses: 55,
    admins: 5,
  },
  applications: { total: 40, pending: 7 },
  training: { courses: 5, enrollments: 32 },
  engagements: { total: 9, active: 3 },
  requests: { total: 12, pending: 4 },
  reviews: 8,
  subscriptionEarnings: 1000,
  placementFees: 240,
  totalEarning: 1240,
  recentApplications: [
    {
      _id: "s1",
      candidateName: "Ada Lovelace",
      positionName: "Bookkeeper",
      status: "submitted",
      score: 81.6,
      submittedAt: "2026-12-01T00:00:00.000Z",
    },
  ],
};

const wrap = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <DashboardPage />
    </QueryClientProvider>,
  );

test("shows live counts, revenue and links recent submissions to their review page", async () => {
  apiRequest.mockImplementation((async (path: string) => ({
    data:
      path === "/dashboard/overview"
        ? overview
        : { year: 2026, summary: { totalRevenue: 1240 }, chartData: [] },
  })) as never);
  wrap();
  expect(await screen.findByText("120")).toBeInTheDocument();
  expect(screen.getByText("7")).toBeInTheDocument();
  expect(
    screen.getByText("$1,240", { selector: "p.text-2xl" }),
  ).toBeInTheDocument();
  expect(await screen.findByText(/total: \$1,240/)).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Review Ada Lovelace" }),
  ).toHaveAttribute("href", "/applications/s1");
  expect(screen.getByText("82")).toBeInTheDocument();
});

test("reports an error instead of fake numbers", async () => {
  apiRequest.mockRejectedValue(new api.ApiError("Forbidden", 403));
  wrap();
  expect((await screen.findAllByRole("alert")).length).toBeGreaterThan(0);
  expect(screen.queryByText("6,800+")).not.toBeInTheDocument();
});
