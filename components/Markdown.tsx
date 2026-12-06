import type { ReactNode } from "react";

// Renders the markdown subset the blog posts use: "## " headings,
// "- " bullet lists, "> " quotes, paragraphs, and inline **bold**,
// *italic*, `code`, [text](url). Nothing else is interpreted and no
// HTML is ever passed through — unknown syntax renders as plain text.

const INLINE_RE = /(\*\*.+?\*\*)|(\*[^*]+\*)|(`[^`]+`)|(\[[^\]]+\]\([^)]+\))/g;

function inline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let last = 0;
  let i = 0;
  INLINE_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = INLINE_RE.exec(text)) !== null) {
    if (match.index > last) {
      nodes.push(text.slice(last, match.index));
    }
    const token = match[0];
    const key = `${keyPrefix}-${i++}`;
    if (token.startsWith("**")) {
      nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("`")) {
      nodes.push(<code key={key}>{token.slice(1, -1)}</code>);
    } else if (token.startsWith("[")) {
      const label = token.slice(1, token.indexOf("]"));
      const href = token.slice(token.indexOf("](") + 2, -1);
      // Only site-relative and http(s) links become anchors — a
      // javascript: (or any other scheme) in a post renders as text,
      // never as a clickable href.
      if (/^(https?:\/\/|\/)/.test(href)) {
        nodes.push(
          <a key={key} href={href}>
            {label}
          </a>
        );
      } else {
        nodes.push(label);
      }
    } else {
      nodes.push(<em key={key}>{token.slice(1, -1)}</em>);
    }
    last = match.index + token.length;
  }
  if (last < text.length) {
    nodes.push(text.slice(last));
  }
  return nodes;
}

export default function Markdown({ text }: { text: string }) {
  const blocks = text.trim().split(/\n\n+/);
  return (
    <div className="markdown">
      {blocks.map((block, i) => {
        const key = `b${i}`;
        if (block.startsWith("## ")) {
          return <h2 key={key}>{inline(block.slice(3), key)}</h2>;
        }
        if (block.startsWith("> ")) {
          return <blockquote key={key}>{inline(block.slice(2), key)}</blockquote>;
        }
        const lines = block.split("\n");
        if (lines.every((line) => line.startsWith("- "))) {
          return (
            <ul key={key}>
              {lines.map((line, j) => (
                <li key={`${key}-${j}`}>{inline(line.slice(2), `${key}-${j}`)}</li>
              ))}
            </ul>
          );
        }
        return <p key={key}>{inline(block.replace(/\n/g, " "), key)}</p>;
      })}
    </div>
  );
}
