import { render, screen } from "@testing-library/react";
import { Sidebar } from "./Sidebar";

jest.mock("next/navigation", () => ({ usePathname: () => "/courses/abc" }));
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
