import { Fragment, type ReactNode } from "react";

/**
 * Identical copy of theresamccoy-website/src/lib/markdown.tsx; change both together.
 *
 * A small, safe Markdown renderer for admin-written content (blog posts).
 *
 * It builds React elements only (never raw HTML), so a post body can't inject
 * markup or scripts. Links are limited to https URLs and mailto addresses;
 * anything else is shown as plain text. Supported: headings (#–###), paragraphs,
 * bullet and numbered lists, block quotes, fenced code, **bold**, *italic*,
 * `code` and [links](https://…).
 */

const SAFE_LINK = /^(https:\/\/[^\s]+|mailto:[^\s@]+@[^\s@]+)$/i;

/** Inline formatting inside one block of text. */
export function renderInline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  // Order matters: code first so its contents aren't formatted.
  const pattern =
    /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*\s][^*]*\*)|(\[[^\]]+\]\([^)\s]+\))/g;
  let last = 0;
  let key = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > last) nodes.push(text.slice(last, index));
    const token = match[0];
    if (match[1]) nodes.push(<code key={key++}>{token.slice(1, -1)}</code>);
    else if (match[2])
      nodes.push(
        <strong key={key++}>{renderInline(token.slice(2, -2))}</strong>,
      );
    else if (match[3])
      nodes.push(<em key={key++}>{renderInline(token.slice(1, -1))}</em>);
    else {
      const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token)!;
      if (SAFE_LINK.test(link[2]))
        nodes.push(
          <a
            key={key++}
            href={link[2]}
            target="_blank"
            rel="noopener noreferrer nofollow"
          >
            {link[1]}
          </a>,
        );
      else nodes.push(link[1]);
    }
    last = index + token.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

type Block =
  | { type: "heading"; level: 1 | 2 | 3; text: string }
  | { type: "paragraph"; text: string }
  | { type: "ul" | "ol"; items: string[] }
  | { type: "quote"; text: string }
  | { type: "code"; text: string };

export function parseBlocks(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    if (line.trim().startsWith("```")) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```"))
        code.push(lines[i++]);
      i++;
      blocks.push({ type: "code", text: code.join("\n") });
      continue;
    }
    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    if (heading) {
      blocks.push({
        type: "heading",
        level: heading[1].length as 1 | 2 | 3,
        text: heading[2].trim(),
      });
      i++;
      continue;
    }
    if (/^\s*[-*]\s+/.test(line) || /^\s*\d+\.\s+/.test(line)) {
      const ordered = /^\s*\d+\.\s+/.test(line);
      const item = ordered ? /^\s*\d+\.\s+/ : /^\s*[-*]\s+/;
      const items: string[] = [];
      while (i < lines.length && item.test(lines[i]))
        items.push(lines[i++].replace(item, "").trim());
      blocks.push({ type: ordered ? "ol" : "ul", items });
      continue;
    }
    if (line.startsWith(">")) {
      const quote: string[] = [];
      while (i < lines.length && lines[i].startsWith(">"))
        quote.push(lines[i++].replace(/^>\s?/, ""));
      blocks.push({ type: "quote", text: quote.join(" ") });
      continue;
    }
    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,3}\s|\s*[-*]\s|\s*\d+\.\s|>|```)/.test(lines[i])
    )
      para.push(lines[i++].trim());
    blocks.push({ type: "paragraph", text: para.join(" ") });
  }
  return blocks;
}

export function Markdown({
  source,
  className,
}: {
  source: string;
  className?: string;
}) {
  return (
    <div className={className}>
      {parseBlocks(source).map((block, index) => {
        switch (block.type) {
          case "heading": {
            // The page already has an h1 (the post title), so body headings start at h2.
            const Tag = (["h2", "h2", "h3"] as const)[block.level - 1];
            return <Tag key={index}>{renderInline(block.text)}</Tag>;
          }
          case "ul":
          case "ol": {
            const List = block.type;
            return (
              <List key={index}>
                {block.items.map((item, j) => (
                  <li key={j}>{renderInline(item)}</li>
                ))}
              </List>
            );
          }
          case "quote":
            return (
              <blockquote key={index}>{renderInline(block.text)}</blockquote>
            );
          case "code":
            return (
              <pre key={index}>
                <code>{block.text}</code>
              </pre>
            );
          default:
            return (
              <Fragment key={index}>
                <p>{renderInline(block.text)}</p>
              </Fragment>
            );
        }
      })}
    </div>
  );
}
