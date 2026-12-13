import { render, screen } from "@testing-library/react";
import { Sidebar } from "./Sidebar";

let mockPath = "/courses/abc";
jest.mock("next/navigation", () => ({ usePathname: () => mockPath }));
jest.mock("next/image", () => ({ __esModule: true, default: () => null }));
jest.mock("next-auth/react", () => ({ signOut: jest.fn() }));

test("groups the admin sections and highlights the current one", () => {
  render(<Sidebar open setOpen={() => {}} />);
  for (const heading of [
    "Overview",
    "People",
    "Vetting",
    "Marketplace",
    "Training",
    "Support & Finance",
    "Site",
  ])
    expect(screen.getByText(heading)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Courses" })).toHaveClass(
    "bg-[#003B3B]",
  );
  expect(screen.getByRole("link", { name: "Payments" })).not.toHaveClass(
    "bg-[#003B3B]",
  );
  expect(
    screen.getByRole("link", { name: "Contracts & Projects" }),
  ).toHaveAttribute("href", "/engagements");
});

test("registers tracks, mentoring and the fee ledger", () => {
  render(<Sidebar open setOpen={() => {}} />);
  expect(screen.getByRole("link", { name: "Tracks" })).toHaveAttribute(
    "href",
    "/tracks",
  );
  expect(screen.getByRole("link", { name: "Mentoring" })).toHaveAttribute(
    "href",
    "/mentoring",
  );
  expect(screen.getByRole("link", { name: "Fee ledger" })).toHaveAttribute(
    "href",
    "/payments/fees",
  );
});

test("on the fee ledger only that entry is highlighted, not Payments", () => {
  mockPath = "/payments/fees";
  render(<Sidebar open setOpen={() => {}} />);
  expect(screen.getByRole("link", { name: "Fee ledger" })).toHaveClass(
    "bg-[#003B3B]",
  );
  expect(screen.getByRole("link", { name: "Payments" })).not.toHaveClass(
    "bg-[#003B3B]",
  );
  mockPath = "/courses/abc";
});
