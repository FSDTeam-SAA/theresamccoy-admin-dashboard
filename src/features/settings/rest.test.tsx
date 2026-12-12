import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as api from "@/lib/api";
import UserFormDialog from "@/app/(dashboard)/users-management/_components/UserFormDialog";
import Reports from "@/features/analytics/Reports";
import { PostEditor } from "@/features/blog/BlogAdmin";
import DisputeQueue from "@/features/disputes/DisputeQueue";
import Subscribers from "@/features/newsletter/Subscribers";
import SettingsForm from "./SettingsForm";

const push = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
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

beforeEach(() => jest.clearAllMocks());

describe("SettingsForm", () => {
  const settings = [
    {
      key: "platformFeePercent",
      label: "Platform fee",
      description: "d",
      default: 10,
      min: 0,
      max: 50,
      unit: "%",
      value: 10,
    },
  ];

  it("saves only the changed value and blocks out-of-range numbers", async () => {
    apiRequest.mockImplementation((async (
      _p: string,
      o?: { method?: string },
    ) =>
      o?.method === "PUT" ? { data: settings } : { data: settings }) as never);
    wrap(<SettingsForm />);
    const input = await screen.findByLabelText("Platform fee");
    const save = screen.getByRole("button", { name: "Save changes" });
    expect(save).toBeDisabled();
    fireEvent.change(input, { target: { value: "75" } });
    expect(await screen.findByRole("alert")).toHaveTextContent(/0 to 50/);
    expect(save).toBeDisabled();
    fireEvent.change(input, { target: { value: "12.5" } });
    fireEvent.click(save);
    await waitFor(() =>
      expect(apiRequest).toHaveBeenCalledWith("/settings", {
        method: "PUT",
        body: { platformFeePercent: 12.5 },
      }),
    );
  });
});

describe("Reports", () => {
  it("renders the funnel and downloads the matching CSV", async () => {
    apiRequest.mockResolvedValue({
      data: [
        {
          stage: "Registered",
          count: 200,
          percentOfRegistered: 100,
          percentOfPreviousStage: null,
        },
        {
          stage: "Application submitted",
          count: 100,
          percentOfRegistered: 50,
          percentOfPreviousStage: 50,
        },
      ],
    } as never);
    downloadFile.mockResolvedValue(undefined);
    wrap(<Reports />);
    expect(
      await screen.findByText("Application submitted"),
    ).toBeInTheDocument();
    expect(screen.getAllByText("50%").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: /Download CSV/ }));
    await waitFor(() =>
      expect(downloadFile).toHaveBeenCalledWith(
        "/analytics/funnel",
        "funnel-report.csv",
        { format: "csv", year: undefined },
      ),
    );
  });
});

describe("DisputeQueue", () => {
  const dispute = {
    _id: "d1",
    status: "open",
    reason: "Work not delivered",
    createdAt: "2026-12-01T00:00:00.000Z",
    raisedBy: { firstName: "Ada", lastName: "L" },
    engagementId: {
      _id: "e1",
      projectTitle: "Cleanup",
      paymentStatus: "paid",
      platformFeeCents: 24000,
    },
    thread: [],
  };

  it("resolves with a fee refund only when a fee was paid", async () => {
    apiRequest.mockImplementation((async (
      path: string,
      o?: { method?: string },
    ) => {
      if (path === "/disputes") return { data: [dispute], meta: { total: 1 } };
      if (path === "/disputes/d1" && !o?.method) return { data: dispute };
      return { data: {} };
    }) as never);
    wrap(<DisputeQueue />);
    fireEvent.click(await screen.findByRole("button", { name: "Handle" }));
    expect(
      await screen.findByText("Work not delivered", { selector: "p" }),
    ).toBeInTheDocument();
    fireEvent.click(
      await screen.findByLabelText(/Refund the platform fee \(\$240\.00\)/),
    );
    fireEvent.change(screen.getByLabelText("Resolution note"), {
      target: { value: "Refunded" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Refund and resolve" }));
    await waitFor(() =>
      expect(apiRequest).toHaveBeenCalledWith("/disputes/d1/resolve", {
        method: "POST",
        body: { note: "Refunded", refund: true },
      }),
    );
  });

  it("offers no refund option when nothing was paid", async () => {
    const unpaid = {
      ...dispute,
      engagementId: { ...dispute.engagementId, paymentStatus: "unpaid" },
    };
    apiRequest.mockImplementation((async (path: string) =>
      path === "/disputes"
        ? { data: [unpaid], meta: { total: 1 } }
        : { data: unpaid }) as never);
    wrap(<DisputeQueue />);
    fireEvent.click(await screen.findByRole("button", { name: "Handle" }));
    await screen.findByLabelText("Resolution note");
    expect(
      screen.queryByLabelText(/Refund the platform fee/),
    ).not.toBeInTheDocument();
  });
});

describe("Subscribers", () => {
  it("lists subscribers and exports the current status", async () => {
    apiRequest.mockResolvedValue({
      data: [
        {
          _id: "s1",
          email: "ada@x.com",
          status: "confirmed",
          confirmedAt: "2026-12-01T00:00:00.000Z",
        },
      ],
      meta: { total: 1 },
    } as never);
    downloadFile.mockResolvedValue(undefined);
    wrap(<Subscribers />);
    expect(await screen.findByText("ada@x.com")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Export CSV/ }));
    await waitFor(() =>
      expect(downloadFile).toHaveBeenCalledWith(
        "/newsletter/subscribers/export",
        "newsletter-subscribers.csv",
        { status: "confirmed" },
      ),
    );
  });
});

describe("PostEditor", () => {
  it("requires a download link for resources and https media, then saves", async () => {
    apiRequest.mockResolvedValue({ data: {} } as never);
    wrap(<PostEditor />);
    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "Month-end checklist" },
    });
    fireEvent.change(screen.getByLabelText("Type"), {
      target: { value: "resource" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save post" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /needs a download link/,
    );
    fireEvent.change(screen.getByLabelText(/Resource download link/), {
      target: { value: "http://insecure.example/x.pdf" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save post" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/https/);
    fireEvent.change(screen.getByLabelText(/Resource download link/), {
      target: { value: "https://files.example/x.pdf" },
    });
    fireEvent.click(screen.getByLabelText(/Published on the website/));
    fireEvent.click(screen.getByRole("button", { name: "Save post" }));
    await waitFor(() =>
      expect(apiRequest).toHaveBeenCalledWith(
        "/blog",
        expect.objectContaining({
          method: "POST",
          body: expect.objectContaining({
            title: "Month-end checklist",
            type: "resource",
            published: true,
            resourceUrl: "https://files.example/x.pdf",
          }),
        }),
      ),
    );
    await waitFor(() => expect(push).toHaveBeenCalledWith("/blog"));
  });
});

describe("UserFormDialog", () => {
  it("enforces a longer password for admins and posts multipart", async () => {
    apiRequest.mockResolvedValue({ data: {} } as never);
    wrap(<UserFormDialog user="new" open onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText("First name"), {
      target: { value: "Ada" },
    });
    fireEvent.change(screen.getByLabelText("Last name"), {
      target: { value: "Lovelace" },
    });
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "ADA@x.com" },
    });
    fireEvent.change(screen.getByLabelText("Role"), {
      target: { value: "admin" },
    });
    fireEvent.change(screen.getByLabelText("Temporary password"), {
      target: { value: "shortpass1" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create user" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /at least 12 characters/,
    );
    fireEvent.change(screen.getByLabelText("Temporary password"), {
      target: { value: "a-much-longer-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create user" }));
    await waitFor(() => expect(apiRequest).toHaveBeenCalled());
    const [path, opts] = apiRequest.mock.calls[0];
    expect([path, opts?.method]).toEqual(["/user", "POST"]);
    const form = opts?.body as FormData;
    expect(form.get("email")).toBe("ada@x.com");
    expect(form.get("role")).toBe("admin");
  });
});
