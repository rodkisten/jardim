import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface GitHubMarkdownProps {
  children: string;
}

const plugins = [remarkGfm];

export function GitHubMarkdown({ children }: GitHubMarkdownProps) {
  return (
    <div
      aria-label="Descrição do pull request"
      className="not-prose min-w-0 space-y-3 break-words text-[13px] leading-relaxed text-foreground"
    >
      <Markdown
        remarkPlugins={plugins}
        skipHtml
        components={{
          h1: ({ children }) => (
            <h3 className="border-b border-border pb-2 text-lg font-semibold">
              {children}
            </h3>
          ),
          h2: ({ children }) => (
            <h4 className="border-b border-border pb-2 text-base font-semibold">
              {children}
            </h4>
          ),
          h3: ({ children }) => (
            <h5 className="text-sm font-semibold">{children}</h5>
          ),
          h4: ({ children }) => (
            <h6 className="text-sm font-medium">{children}</h6>
          ),
          p: ({ children }) => (
            <p className="my-2 leading-relaxed">{children}</p>
          ),
          a: ({ children, href }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="break-all text-sky-600 underline decoration-sky-600/30 underline-offset-2 [[data-theme=dark]_&]:text-sky-400"
            >
              {children}
            </a>
          ),
          ul: ({ children, className }) => (
            <ul
              className={
                className?.includes("contains-task-list")
                  ? "my-2 space-y-1 pl-1"
                  : "my-2 list-disc space-y-1 pl-5"
              }
            >
              {children}
            </ul>
          ),
          ol: ({ children, start }) => (
            <ol start={start} className="my-2 list-decimal space-y-1 pl-5">
              {children}
            </ol>
          ),
          li: ({ children, className }) => (
            <li
              className={
                className?.includes("task-list-item") ? "list-none" : "pl-0.5"
              }
            >
              {children}
            </li>
          ),
          input: ({ checked }) => (
            <input
              type="checkbox"
              checked={Boolean(checked)}
              disabled
              className="mr-2 size-3.5 align-middle accent-neutral-500"
            />
          ),
          blockquote: ({ children }) => (
            <blockquote className="my-3 border-l-2 border-border pl-3 text-muted-foreground">
              {children}
            </blockquote>
          ),
          pre: ({ children }) => (
            <pre className="my-3 overflow-x-auto rounded-lg border border-border bg-muted/60 p-3 font-mono text-xs">
              {children}
            </pre>
          ),
          code: ({ children, className }) => (
            <code
              className={
                className
                  ? `${className} font-mono text-xs`
                  : "rounded bg-muted px-1 py-0.5 font-mono text-xs"
              }
            >
              {children}
            </code>
          ),
          table: ({ children }) => (
            <div className="my-3 max-w-full overflow-x-auto rounded-lg border border-border">
              <table className="w-full border-collapse text-left text-xs">
                {children}
              </table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border-b border-border bg-muted/60 px-3 py-2 font-semibold">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b border-border px-3 py-2">{children}</td>
          ),
          hr: () => <hr className="my-4 border-border" />,
          img: ({ alt }) => (
            <span className="text-xs italic text-muted-foreground">
              {alt || "Imagem externa"}
            </span>
          ),
        }}
      >
        {children}
      </Markdown>
    </div>
  );
}
