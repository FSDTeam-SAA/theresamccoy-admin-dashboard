import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as api from "@/lib/api";
import BusinessOwnerReview from "./BusinessOwnerReview";

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));
jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  apiRequest: jest.fn(),
}));
const apiRequest = jest.mocked(api.apiRequest);

const changed = {
  _id: "b1",
  status: "approved",
  fullName: "Sarah Lee",
  businessName: "Acme Bakery",
  needsReview: true,
  changedFields: ["industry", "supportType"],
};

const wrap = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <BusinessOwnerReview />
    </QueryClientProvider>,
  );

beforeEach(() => jest.clearAllMocks());

test("filters to changed approved businesses and confirms their changes", async () => {
  apiRequest.mockImplementation((async (path: string) =>
    path === "/businesswoner"
      ? { data: [changed], meta: { total: 1 } }
      : { data: {} }) as never);
  wrap();
  fireEvent.click(
    screen.getByLabelText(/Only approved businesses that changed/),
  );
  await waitFor(() =>
    expect(apiRequest).toHaveBeenLastCalledWith(
      "/businesswoner",
      expect.objectContaining({
        query: expect.objectContaining({
          needsReview: "true",
          status: undefined,
        }),
      }),
    ),
  );
  expect(await screen.findByText("Changed")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /View/i }));
  expect(
    await screen.findByText(/Changed since approval: Industry, Support type/),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Confirm changes" }));
  await waitFor(() =>
    expect(apiRequest).toHaveBeenCalledWith("/businesswoner/b1/approve", {
      method: "PATCH",
    }),
  );
});
