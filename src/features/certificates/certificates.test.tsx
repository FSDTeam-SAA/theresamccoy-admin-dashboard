import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as api from "@/lib/api";
import CertificateList from "./CertificateList";

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));
jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  apiRequest: jest.fn(),
}));
const apiRequest = jest.mocked(api.apiRequest);

const rows = [
  {
    _id: "e1",
    status: "Pending",
    certificateID: null,
    issueDate: null,
    completionDate: "2026-11-01T00:00:00.000Z",
    bookkeeperId: {
      _id: "b1",
      firstName: "Ada",
      lastName: "L",
      email: "ada@x.com",
    },
    courseId: { _id: "c1", name: "Payroll" },
  },
  {
    _id: "k1",
    status: "Given",
    certificateID: "TBM-2026-AB12CD34",
    issueDate: "2026-11-02T00:00:00.000Z",
    completionDate: "2026-11-01T00:00:00.000Z",
    bookkeeperId: {
      _id: "b2",
      firstName: "Sam",
      lastName: "K",
      email: "sam@x.com",
    },
    courseId: { _id: "c1", name: "Payroll" },
  },
];

const wrap = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <CertificateList />
    </QueryClientProvider>,
  );

test("issues a pending certificate with just the bookkeeper and course", async () => {
  apiRequest.mockImplementation((async (_p: string, o?: { method?: string }) =>
    o?.method === "POST"
      ? { data: {} }
      : { data: rows, meta: { total: 2 } }) as never);
  wrap();
  fireEvent.click(
    await screen.findByRole("button", { name: "Issue certificate" }),
  );
  await waitFor(() =>
    expect(apiRequest).toHaveBeenCalledWith("/certificate", {
      method: "POST",
      body: { bookkeeperId: "b1", courseId: "c1" },
    }),
  );
});

test("revokes an issued certificate after confirmation", async () => {
  apiRequest.mockImplementation((async (_p: string, o?: { method?: string }) =>
    o?.method === "DELETE"
      ? { data: {} }
      : { data: rows, meta: { total: 2 } }) as never);
  wrap();
  fireEvent.click(await screen.findByRole("tab", { name: "given" }));
  expect(screen.getByText("TBM-2026-AB12CD34")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Revoke" }));
  fireEvent.click(
    await screen.findByRole("button", { name: "Revoke", hidden: false }),
  );
});
