import { render, screen } from "@testing-library/react";
import { Markdown, parseBlocks } from "./markdown";

describe("Markdown", () => {
  it("renders headings (starting at h2), lists, quotes and inline formatting", () => {
    render(
      <Markdown
        source={
          "# Title\n\nSome **bold** and *italic* and `code`.\n\n- one\n- two\n\n1. first\n2. second\n\n> quoted"
        }
      />,
    );
    expect(
      screen.getByRole("heading", { level: 2, name: "Title" }),
    ).toBeInTheDocument();
    expect(screen.getByText("bold").tagName).toBe("STRONG");
    expect(screen.getByText("italic").tagName).toBe("EM");
    expect(screen.getByText("code").tagName).toBe("CODE");
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    expect(screen.getByText("quoted").tagName).toBe("BLOCKQUOTE");
  });

  it("allows https and mailto links only, opening safely", () => {
    render(
      <Markdown
        source={
          "[ok](https://example.com/a) [mail](mailto:a@b.co) [bad](javascript:alert(1)) [http](http://x.io)"
        }
      />,
    );
    const ok = screen.getByRole("link", { name: "ok" });
    expect(ok).toHaveAttribute("href", "https://example.com/a");
    expect(ok).toHaveAttribute("rel", expect.stringContaining("noopener"));
    expect(screen.getByRole("link", { name: "mail" })).toHaveAttribute(
      "href",
      "mailto:a@b.co",
    );
    expect(screen.queryByRole("link", { name: "bad" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "http" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/bad/)).toBeInTheDocument();
  });

  it("never turns raw HTML into elements", () => {
    const { container } = render(
      <Markdown
        source={
          "<script>alert(1)</script> <img src=x onerror=alert(1)>\n\n```\n<b>not bold</b>\n```"
        }
      />,
    );
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("pre code")?.textContent).toBe(
      "<b>not bold</b>",
    );
    expect(container.textContent).toContain("<script>alert(1)</script>");
  });

  it("keeps consecutive lines of a paragraph together and handles empty input", () => {
    expect(parseBlocks("line one\nline two\n\nnext")).toEqual([
      { type: "paragraph", text: "line one line two" },
      { type: "paragraph", text: "next" },
    ]);
    expect(parseBlocks("   \n")).toEqual([]);
  });
});
