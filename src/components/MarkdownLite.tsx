"use client";

import React from "react";
import katex from "katex";

function renderKatexHtml(expr: string, displayMode: boolean): string {
  try {
    return katex.renderToString(expr.trim(), {
      displayMode,
      throwOnError: false,
      strict: false,
      output: "htmlAndMathml",
    });
  } catch {
    return expr;
  }
}

function isLikelyInlineMath(inner: string): boolean {
  const trimmed = inner.trim();
  if (!trimmed) return false;
  // Exclude currency values like "$12,578" or "$ 100"
  if (/^[\d,.\s]+$/.test(trimmed)) return false;
  if (/^\s|\s$/.test(inner) && trimmed.length > 1) return false;
  // Must look like math or single variable (not English prose between two $ signs)
  const wordCount = trimmed.split(/\s+/).length;
  if (wordCount > 8 && !/[\\^_{}=<>+\-*/]/.test(trimmed)) return false;
  return true;
}

/**
 * Formats plain ASCII math notations like x^2, 2^(3n), a_q, h_max, and [1 mark] badges
 * cleanly when not already inside KaTeX or code spans.
 */
function renderPlainMathSegments(text: string, keyPrefix: string): React.ReactNode[] {
  // Match marking-scheme tags like [0.5 mark], [1.5 marks], or super/subscripts like 2^(3n), x^2, h_max, a_q
  const tokenRegex =
    /(\[\d+(?:\.\d+)?\s+marks?\]|[A-Za-z0-9)\]]+\^(?:\([^)]+\)|[0-9a-zA-Z+\-−]+)|[A-Za-z]+_(?:\([^)]+\)|[a-zA-Z0-9]{1,6})(?![a-zA-Z0-9_]))/g;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(
        <React.Fragment key={`${keyPrefix}-t-${idx++}`}>
          {text.slice(lastIndex, match.index)}
        </React.Fragment>
      );
    }

    const token = match[0];
    if (token.startsWith("[") && /marks?\]$/i.test(token)) {
      nodes.push(
        <span
          key={`${keyPrefix}-m-${idx++}`}
          className="mx-0.5 inline-block rounded-md bg-sky-100/90 px-1.5 py-0.5 text-[11px] font-bold text-blue-800 border border-sky-200/70 align-baseline"
        >
          {token.slice(1, -1)}
        </span>
      );
    } else if (token.includes("^")) {
      const caretIdx = token.indexOf("^");
      const base = token.slice(0, caretIdx);
      let exp = token.slice(caretIdx + 1);
      if (exp.startsWith("(") && exp.endsWith(")")) {
        exp = exp.slice(1, -1);
      }
      nodes.push(
        <span key={`${keyPrefix}-sup-${idx++}`}>
          {base}
          <sup className="text-[0.75em] font-semibold leading-none">{exp}</sup>
        </span>
      );
    } else if (token.includes("_")) {
      const underIdx = token.indexOf("_");
      const base = token.slice(0, underIdx);
      let sub = token.slice(underIdx + 1);
      if (sub.startsWith("(") && sub.endsWith(")")) {
        sub = sub.slice(1, -1);
      }
      nodes.push(
        <span key={`${keyPrefix}-sub-${idx++}`}>
          {base}
          <sub className="text-[0.75em] font-semibold leading-none">{sub}</sub>
        </span>
      );
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(
      <React.Fragment key={`${keyPrefix}-t-${idx++}`}>
        {text.slice(lastIndex)}
      </React.Fragment>
    );
  }

  return nodes;
}

export function InlineRichText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  // Tokenize code spans, LaTeX delimiters ($$...$$, \[...\], \(...\), $...$), **bold**, and *italic*
  const tokenRegex =
    /(`[^`\n]+`|\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|(?<![A-Za-z0-9\\])\$[^$\n]+?\$(?![0-9])|\*\*[^*\n]+\*\*|(?<!\s)\*[^\s*\n](?:[^*\n]*?[^\s*\n])?\*(?!\s))/g;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(
        ...renderPlainMathSegments(text.slice(lastIndex, match.index), `p-${idx++}`)
      );
    }

    const part = match[0];

    if (part.startsWith("`") && part.endsWith("`")) {
      nodes.push(
        <code
          key={`c-${idx++}`}
          className="rounded bg-blue-50 px-1.5 py-0.5 font-mono text-[0.86em] text-blue-800 border border-blue-100"
        >
          {part.slice(1, -1)}
        </code>
      );
    } else if (
      (part.startsWith("$$") && part.endsWith("$$")) ||
      (part.startsWith("\\[") && part.endsWith("\\]"))
    ) {
      const expr = part.slice(2, -2);
      const html = renderKatexHtml(expr, true);
      nodes.push(
        <span
          key={`kd-${idx++}`}
          className="my-1.5 block overflow-x-auto rounded-xl bg-slate-50/90 border border-slate-200/80 px-3 py-2 text-center"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    } else if (part.startsWith("\\(") && part.endsWith("\\)")) {
      const expr = part.slice(2, -2);
      const html = renderKatexHtml(expr, false);
      nodes.push(
        <span
          key={`ki-${idx++}`}
          className="inline-block align-baseline"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    } else if (part.startsWith("$") && part.endsWith("$")) {
      const expr = part.slice(1, -1);
      if (isLikelyInlineMath(expr)) {
        const html = renderKatexHtml(expr, false);
        nodes.push(
          <span
            key={`ki-${idx++}`}
            className="inline-block align-baseline"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      } else {
        nodes.push(
          ...renderPlainMathSegments(part, `np-${idx++}`)
        );
      }
    } else if (part.startsWith("**") && part.endsWith("**")) {
      nodes.push(
        <strong key={`b-${idx++}`} className="font-bold text-slate-900">
          {renderPlainMathSegments(part.slice(2, -2), `b-${idx}`)}
        </strong>
      );
    } else if (part.startsWith("*") && part.endsWith("*")) {
      nodes.push(
        <em key={`i-${idx++}`} className="italic text-slate-700">
          {renderPlainMathSegments(part.slice(1, -1), `i-${idx}`)}
        </em>
      );
    }

    lastIndex = match.index + part.length;
  }

  if (lastIndex < text.length) {
    nodes.push(...renderPlainMathSegments(text.slice(lastIndex), `tail-${idx++}`));
  }

  if (className) {
    return <span className={className}>{nodes}</span>;
  }
  return <>{nodes}</>;
}

/**
 * Splits out inline [Diagram: ...] / [Diagram description: ...] / [Cartoon ...] segments
 * into their own visual blocks so question stems remain crisp and scannable.
 */
function preprocessVisualBlocks(raw: string): string {
  return raw
    .replace(
      /\s*(\[(?:Diagram(?:\s+description)?|Cartoon(?:\s+titled)?)\s*:?[^\]]+\])/gi,
      "\n$1\n"
    )
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function isMarkdownSeparatorLine(line: string): boolean {
  const stripped = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  if (!stripped.includes("|")) return false;
  return stripped.split("|").every((cell) => /^:?-{2,}:?$/.test(cell.trim()));
}

function parseTableRows(lines: string[]): { headers: string[]; rows: string[][] } | null {
  const cleaned = lines
    .map((l) => l.trim())
    .filter((l) => l && !isMarkdownSeparatorLine(l));
  if (cleaned.length < 2) return null;

  const splitRow = (line: string) =>
    line
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((cell) => cell.trim());

  const headers = splitRow(cleaned[0]);
  if (headers.length < 2) return null;

  const rows = cleaned.slice(1).map(splitRow);
  return { headers, rows };
}

function renderTableElement(
  table: { headers: string[]; rows: string[][] },
  key: string | number,
  caption?: string
) {
  return (
    <div
      key={key}
      className="my-2 overflow-x-auto rounded-2xl border border-blue-100 bg-white shadow-xs"
    >
      {caption && (
        <div className="bg-blue-50/80 border-b border-blue-100 px-3 py-1.5 text-[11px] font-bold text-blue-900">
          <InlineRichText text={caption} />
        </div>
      )}
      <table className="w-full text-left text-xs border-collapse">
        <thead>
          <tr className="bg-sky-50/90 border-b border-blue-100 text-slate-800">
            {table.headers.map((h, i) => (
              <th key={i} className="px-3 py-2 font-bold whitespace-nowrap">
                <InlineRichText text={h} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {table.rows.map((row, rIdx) => (
            <tr key={rIdx} className={rIdx % 2 === 1 ? "bg-slate-50/50" : "bg-white"}>
              {table.headers.map((_, cIdx) => (
                <td key={cIdx} className="px-3 py-2 text-slate-700 align-top">
                  <InlineRichText text={row[cIdx] ?? ""} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function renderFormattedLinePrefix(line: string): React.ReactNode {
  const prefixMatch = line.match(
    /^(Case Study|Question|Given|To prove|Construction|Proof|Assertion\s*\(A\)|Reason\s*\(R\)|Marking Scheme(?:\s*\([^)]+\))?)\s*:\s*(.*)$/i
  );
  if (prefixMatch) {
    return (
      <>
        <span className="font-bold text-blue-900">{prefixMatch[1]}: </span>
        <InlineRichText text={prefixMatch[2]} />
      </>
    );
  }
  return <InlineRichText text={line} />;
}

export function MarkdownLite({
  text,
  className = "space-y-2 text-sm leading-relaxed text-slate-700",
}: {
  text: string;
  className?: string;
}) {
  const normalized = preprocessVisualBlocks(text || "");
  const lines = normalized.split("\n");
  const blocks: React.ReactNode[] = [];

  let i = 0;
  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      blocks.push(<div key={`sp-${i}`} className="h-0.5" />);
      i++;
      continue;
    }

    // 1. Multi-line Display Math Block ($$ ... $$ or \[ ... \])
    if (trimmed.startsWith("$$") || trimmed.startsWith("\\[")) {
      const endDelim = trimmed.startsWith("$$") ? "$$" : "\\]";
      if (trimmed.length > 4 && trimmed.endsWith(endDelim)) {
        const expr = trimmed.slice(2, -2);
        blocks.push(
          <div
            key={`dm-${i}`}
            className="my-1.5 overflow-x-auto rounded-2xl bg-slate-50/90 border border-slate-200/80 px-3 py-2 text-center"
            dangerouslySetInnerHTML={{ __html: renderKatexHtml(expr, true) }}
          />
        );
        i++;
        continue;
      }
      const mathLines: string[] = [trimmed.slice(2)];
      let j = i + 1;
      let closed = false;
      while (j < lines.length) {
        const lTrim = lines[j].trim();
        if (lTrim.endsWith(endDelim)) {
          mathLines.push(lTrim.slice(0, -2));
          closed = true;
          break;
        }
        mathLines.push(lines[j]);
        j++;
      }
      if (closed) {
        blocks.push(
          <div
            key={`dm-${i}`}
            className="my-1.5 overflow-x-auto rounded-2xl bg-slate-50/90 border border-slate-200/80 px-3 py-2 text-center"
            dangerouslySetInnerHTML={{ __html: renderKatexHtml(mathLines.join("\n"), true) }}
          />
        );
        i = j + 1;
        continue;
      }
    }

    // 2. [Table: ... ] multi-line structured block
    if (/^\[Table:/i.test(trimmed)) {
      const tableLines: string[] = [trimmed];
      let j = i;
      while (!tableLines[tableLines.length - 1].endsWith("]") && j + 1 < lines.length) {
        j++;
        tableLines.push(lines[j].trim());
      }
      const joined = tableLines.join("\n").replace(/^\[Table:\s*/i, "").replace(/\]$/, "");
      const subLines = joined.split("\n").map((s) => s.trim()).filter(Boolean);
      const headerLine = subLines[0] || "";
      const colMatch = headerLine.match(/^(.*?)\s*(?:—|-)?\s*Columns:\s*(.+)$/i);
      const caption = colMatch ? colMatch[1].trim() : undefined;
      const colHeader = colMatch ? colMatch[2].trim() : headerLine;
      const bodyLines = subLines.slice(1).map((r) => {
        // Convert "A: 12,578 | 76.4 | ..." to "A | 12,578 | 76.4 | ..."
        const colonRow = r.match(/^([A-Za-z0-9]+):\s*(.+)$/);
        return colonRow ? `${colonRow[1]} | ${colonRow[2]}` : r;
      });
      const parsed = parseTableRows([colHeader, ...bodyLines]);
      if (parsed) {
        blocks.push(renderTableElement(parsed, `tbl-blk-${i}`, caption));
        i = j + 1;
        continue;
      }
    }

    // 3. Pipe Tables (consecutive lines containing "|")
    if (trimmed.includes("|") && i + 1 < lines.length && lines[i + 1].includes("|")) {
      const tableLines: string[] = [];
      let j = i;
      while (j < lines.length && lines[j].trim().includes("|")) {
        tableLines.push(lines[j]);
        j++;
      }
      const parsed = parseTableRows(tableLines);
      if (parsed) {
        blocks.push(renderTableElement(parsed, `tbl-${i}`));
        i = j;
        continue;
      }
    }

    // 4. Visual Diagram / Cartoon Callout
    const diagMatch = trimmed.match(
      /^\[(Diagram(?:\s+description)?|Cartoon(?:\s+titled)?)\s*:?\s*([\s\S]+)\]$/i
    );
    if (diagMatch) {
      const label = /cartoon/i.test(diagMatch[1]) ? "Cartoon Description" : "Figure / Diagram Note";
      blocks.push(
        <div
          key={`diag-${i}`}
          className="my-1.5 rounded-2xl border border-dashed border-sky-300 bg-sky-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-slate-700"
        >
          <span className="mb-1 inline-block rounded-md bg-sky-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-800">
            {label}
          </span>
          <div>
            <InlineRichText text={diagMatch[2].trim()} />
          </div>
        </div>
      );
      i++;
      continue;
    }

    // 5. Extract Header Badge [Extract — ...]
    const extractMatch = trimmed.match(/^\[(Extract[^\]]+)\]$/i);
    if (extractMatch) {
      blocks.push(
        <div
          key={`ext-${i}`}
          className="inline-flex items-center rounded-lg bg-indigo-50 border border-indigo-200/70 px-2.5 py-0.5 text-[11px] font-bold text-indigo-800"
        >
          {extractMatch[1]}
        </div>
      );
      i++;
      continue;
    }

    // 6. Blockquote
    if (trimmed.startsWith("> ")) {
      blocks.push(
        <blockquote
          key={`bq-${i}`}
          className="border-l-3 border-sky-400 bg-sky-50/70 px-3 py-1.5 rounded-r-xl text-xs text-slate-600"
        >
          <InlineRichText text={trimmed.slice(2)} />
        </blockquote>
      );
      i++;
      continue;
    }

    // 7. Headings
    if (trimmed.startsWith("### ") || trimmed.startsWith("## ")) {
      const clean = trimmed.replace(/^#{2,3}\s+/, "");
      blocks.push(
        <h4 key={`h-${i}`} className="font-bold text-slate-900 text-sm pt-1">
          <InlineRichText text={clean} />
        </h4>
      );
      i++;
      continue;
    }

    // 8. Bullet Lists (- , * , • ) with indent awareness
    const indentMatch = rawLine.match(/^(\s*)/);
    const isIndented = (indentMatch?.[1]?.length || 0) >= 2;
    if (/^[-*•]\s+/.test(trimmed)) {
      blocks.push(
        <div
          key={`ul-${i}`}
          className={`flex items-start gap-2 ${isIndented ? "pl-5" : "pl-1"}`}
        >
          <span
            className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${
              isIndented ? "bg-sky-400" : "bg-blue-500"
            }`}
          />
          <span className="min-w-0 flex-1">
            <InlineRichText text={trimmed.replace(/^[-*•]\s+/, "")} />
          </span>
        </div>
      );
      i++;
      continue;
    }

    // 9. Numbered / Lettered Steps (1. , 1) , (i) , (a) )
    const numMatch = trimmed.match(/^(\d+[.)]|\([ivx]+\)|\([a-z]\))\s+(.*)$/i);
    if (numMatch) {
      blocks.push(
        <div
          key={`ol-${i}`}
          className={`flex items-start gap-2 ${isIndented ? "pl-5" : "pl-1"}`}
        >
          <span className="font-bold text-blue-700 shrink-0 tabular-nums">
            {numMatch[1]}
          </span>
          <span className="min-w-0 flex-1">
            <InlineRichText text={numMatch[2]} />
          </span>
        </div>
      );
      i++;
      continue;
    }

    // 10. Regular line / paragraph
    blocks.push(
      <p key={`p-${i}`} className="break-words">
        {renderFormattedLinePrefix(trimmed)}
      </p>
    );
    i++;
  }

  return <div className={className}>{blocks}</div>;
}
