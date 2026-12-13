import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as api from "@/lib/api";
import CmsEditor from "./CmsEditor";

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));
jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  apiRequest: jest.fn(),
}));
const apiRequest = jest.mocked(api.apiRequest);
const wrap = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <CmsEditor />
    </QueryClientProvider>,
  );

beforeEach(() => jest.clearAllMocks());

test("a page with no saved content starts empty; sections save with trimmed, optional fields dropped", async () => {
  apiRequest.mockImplementation((async (
    _p: string,
    o?: { method?: string },
  ) => {
    if (o?.method === "PUT") return { data: {} };
    throw new api.ApiError("Page content not found", 404);
  }) as never);
  wrap();
  fireEvent.click(await screen.findByRole("button", { name: /Add section/ }));
  fireEvent.change(screen.getByLabelText("Title"), {
    target: { value: " Hero " },
  });
  fireEvent.click(screen.getByRole("button", { name: "+ Add item" }));
  fireEvent.change(screen.getByLabelText("Item 1 title"), {
    target: { value: "Vetted bookkeepers" },
  });
  fireEvent.click(screen.getByLabelText(/Published/));
  fireEvent.click(screen.getByRole("button", { name: "Save page" }));
  await waitFor(() =>
    expect(apiRequest).toHaveBeenCalledWith("/content/admin/home", {
      method: "PUT",
      body: {
        published: true,
        sections: [
          {
            key: "section_1",
            title: "Hero",
            description: undefined,
            imageUrl: undefined,
            items: [
              {
                title: "Vetted bookkeepers",
                description: undefined,
                imageUrl: undefined,
                linkUrl: undefined,
              },
            ],
          },
        ],
      },
    }),
  );
});

test("rejects non-https links before calling the API", async () => {
  apiRequest.mockResolvedValue({
    data: { published: true, sections: [{ key: "a", title: "A", items: [] }] },
  } as never);
  wrap();
  fireEvent.change(await screen.findByLabelText("Image link (https)"), {
    target: { value: "http://insecure.example/x.png" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save page" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/https/);
  expect(apiRequest).toHaveBeenCalledTimes(1);
});

test("adds the contact details section the website reads, pre-filled with its items", async () => {
  apiRequest.mockImplementation((async (
    _p: string,
    o?: { method?: string },
  ) => {
    if (o?.method === "PUT") return { data: {} };
    throw new api.ApiError("Page content not found", 404);
  }) as never);
  wrap();
  fireEvent.click(await screen.findByRole("tab", { name: "contact" }));
  fireEvent.click(
    await screen.findByRole("button", { name: "Add Contact details" }),
  );
  fireEvent.change(screen.getByLabelText("Item 1 description"), {
    target: { value: "hello@marketplace.example" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save page" }));
  await waitFor(() =>
    expect(apiRequest).toHaveBeenCalledWith(
      "/content/admin/contact",
      expect.objectContaining({
        method: "PUT",
        body: expect.objectContaining({
          sections: [
            expect.objectContaining({
              key: "details",
              items: [
                expect.objectContaining({
                  title: "Email",
                  description: "hello@marketplace.example",
                }),
                expect.objectContaining({ title: "Phone" }),
                expect.objectContaining({ title: "Address" }),
              ],
            }),
          ],
        }),
      }),
    ),
  );
  // Once added, the guide marks it instead of offering it again.
  expect(
    screen.queryByRole("button", { name: "Add Contact details" }),
  ).not.toBeInTheDocument();
});

test("lists the FAQ and legal pages", async () => {
  apiRequest.mockRejectedValue(new api.ApiError("Page content not found", 404));
  wrap();
  for (const slug of ["faq", "privacy", "terms"])
    expect(await screen.findByRole("tab", { name: slug })).toBeInTheDocument();
});
