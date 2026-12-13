import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as api from "@/lib/api";
import TrackList, { move } from "./TrackList";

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

const courses = [
  { _id: "c1", name: "Payroll", status: "published", modules: [] },
  { _id: "c2", name: "Tax", status: "published", modules: [] },
  { _id: "c3", name: "Draft course", status: "draft", modules: [] },
];
const forms = [{ _id: "f1", title: "Capstone exam", status: "published" }];
const track = {
  _id: "t1",
  name: "AR Specialist",
  status: "draft",
  courseIds: ["c1", "c2"],
  capstoneFormId: "f1",
};

function mockApi(
  overrides: (path: string, o?: { method?: string }) => unknown = () =>
    undefined,
) {
  apiRequest.mockImplementation((async (
    path: string,
    o?: { method?: string },
  ) => {
    const custom = overrides(path, o);
    if (custom !== undefined) return custom;
    if (path === "/track/admin" && !o?.method) return { data: [track] };
    if (path.startsWith("/course")) return { data: courses };
    if (path === "/admin/application-forms") return { data: forms };
    return { data: {} };
  }) as never);
}

beforeEach(() => jest.clearAllMocks());

test("move reorders within bounds", () => {
  expect(move(["a", "b", "c"], 0, 1)).toEqual(["b", "a", "c"]);
  expect(move(["a", "b", "c"], 0, -1)).toEqual(["a", "b", "c"]);
});

test("lists tracks with course count and opens completions", async () => {
  mockApi((path) =>
    path === "/track/admin/t1/completions"
      ? {
          data: [
            {
              _id: "x1",
              completedAt: "2026-12-01T00:00:00.000Z",
              userId: { firstName: "Ada", lastName: "L", email: "ada@x.com" },
            },
          ],
        }
      : undefined,
  );
  wrap(<TrackList />);
  expect(await screen.findByText("AR Specialist")).toBeInTheDocument();
  expect(
    screen.getByText(/2 courses · capstone assessment/),
  ).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: "Completions of AR Specialist" }),
  );
  expect(await screen.findByText("Ada L")).toBeInTheDocument();
  expect(screen.getByText("ada@x.com")).toBeInTheDocument();
});

test("creates a track with ordered courseIds and no capstone as null", async () => {
  mockApi((path, o) =>
    path === "/track/admin" && o?.method === "POST"
      ? { data: { ...track, _id: "t2" } }
      : undefined,
  );
  wrap(<TrackList />);
  fireEvent.click(await screen.findByRole("button", { name: /New track/ }));
  fireEvent.change(await screen.findByLabelText("Track name"), {
    target: { value: "New one" },
  });
  const add = screen.getByLabelText("Add a published course");
  await waitFor(() =>
    expect(screen.getByRole("option", { name: "Payroll" })).toBeInTheDocument(),
  );
  expect(screen.queryByRole("option", { name: "Draft course" })).toBeNull();
  fireEvent.change(add, { target: { value: "c1" } });
  fireEvent.change(add, { target: { value: "c2" } });
  fireEvent.click(screen.getByRole("button", { name: "Move Tax up" }));
  fireEvent.click(screen.getByRole("button", { name: "Save track" }));
  await waitFor(() =>
    expect(apiRequest).toHaveBeenCalledWith("/track/admin", {
      method: "POST",
      body: {
        name: "New one",
        description: "",
        courseIds: ["c2", "c1"],
        capstoneFormId: null,
        status: "draft",
      },
    }),
  );
});

test("editing keeps the order, sends the capstone, can remove it, and shows server errors", async () => {
  mockApi((path, o) => {
    if (path === "/track/admin/t1" && o?.method === "PATCH")
      throw new api.ApiError(
        "Only published courses can be part of a published track",
        400,
      );
    return undefined;
  });
  wrap(<TrackList />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Edit AR Specialist" }),
  );
  await waitFor(() =>
    expect(screen.getByLabelText("Capstone assessment (optional)")).toHaveValue(
      "f1",
    ),
  );
  fireEvent.change(screen.getByLabelText("Status"), {
    target: { value: "published" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save track" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Only published courses can be part of a published track",
  );
  expect(apiRequest).toHaveBeenCalledWith("/track/admin/t1", {
    method: "PATCH",
    body: expect.objectContaining({
      courseIds: ["c1", "c2"],
      capstoneFormId: "f1",
      status: "published",
    }),
  });
  fireEvent.change(screen.getByLabelText("Capstone assessment (optional)"), {
    target: { value: "" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save track" }));
  await waitFor(() =>
    expect(apiRequest).toHaveBeenCalledWith("/track/admin/t1", {
      method: "PATCH",
      body: expect.objectContaining({ capstoneFormId: null }),
    }),
  );
});

test("deletes a track after confirmation", async () => {
  mockApi();
  wrap(<TrackList />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Delete AR Specialist" }),
  );
  expect(screen.getByText("Delete this track?")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Delete" }));
  await waitFor(() =>
    expect(apiRequest).toHaveBeenCalledWith("/track/admin/t1", {
      method: "DELETE",
    }),
  );
});
