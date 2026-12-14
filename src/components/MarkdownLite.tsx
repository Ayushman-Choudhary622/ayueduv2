"use client";

import React from "react";

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return (
        <em key={i} className="italic text-slate-700">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={i}
          className="rounded bg-blue-50 px-1.5 py-0.5 font-mono text-[0.85em] text-blue-800 border border-blue-100"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

export function MarkdownLite({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-slate-700">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trimEnd();
        if (!line.trim()) {
          return <div key={idx} className="h-1" />;
        }
        if (line.startsWith("> ")) {
          return (
            <blockquote
              key={idx}
              className="border-l-3 border-sky-400 bg-sky-50/70 px-3 py-1.5 rounded-r-lg text-xs text-slate-600"
            >
              {renderInline(line.slice(2))}
            </blockquote>
          );
        }
        if (line.startsWith("### ") || line.startsWith("## ")) {
          const clean = line.replace(/^#{2,3}\s+/, "");
          return (
            <h4 key={idx} className="font-bold text-slate-900 text-sm pt-1">
              {renderInline(clean)}
            </h4>
          );
        }
        if (/^[-*]\s+/.test(line.trim())) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
              <span>{renderInline(line.trim().replace(/^[-*]\s+/, ""))}</span>
            </div>
          );
        }
        if (/^\d+\)\s+|^\d+\.\s+/.test(line.trim())) {
          const match = line.trim().match(/^(\d+[.)])\s+(.*)$/);
          if (match) {
            return (
              <div key={idx} className="flex items-start gap-2 pl-1">
                <span className="font-semibold text-blue-700 shrink-0">{match[1]}</span>
                <span>{renderInline(match[2])}</span>
              </div>
            );
          }
        }
        return <p key={idx}>{renderInline(line)}</p>;
      })}
    </div>
  );
}
