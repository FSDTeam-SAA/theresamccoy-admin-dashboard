import { Markdown } from "@/lib/markdown";
import { cn } from "@/lib/utils";

/** Collapsible preview of admin-written Markdown, rendered as the website will. */
export function MarkdownPreview({
  source,
  className,
}: {
  source: string;
  className?: string;
}) {
  if (!source.trim()) return null;
  return (
    <details className={cn("text-xs", className)}>
      <summary className="cursor-pointer text-[#245858]">Preview</summary>
      <Markdown
        source={source}
        className={cn(
          "mt-2 max-w-none rounded-md border border-[#E3EAE7] bg-white p-3 text-sm text-[#102a2b]",
          "[&_h2]:mt-3 [&_h2]:text-base [&_h2]:font-semibold [&_h3]:mt-2 [&_h3]:font-semibold",
          "[&_p]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5",
          "[&_a]:text-[#245858] [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:pl-3",
          "[&_code]:rounded [&_code]:bg-[#F4F8F7] [&_code]:px-1 [&_pre]:overflow-x-auto",
        )}
      />
    </details>
  );
}
