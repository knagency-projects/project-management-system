import { Fragment, type ReactNode } from "react";

/** A small, safe markdown renderer for agent replies: paragraphs, lists, tables, headings, bold, code and links. No raw HTML. */
export function Markdown({ text }: { text: string }) {
  const lines = text.replace(/\r/g, "").split("\n");
  const out: ReactNode[] = [];
  let i = 0;
  let key = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    // table
    if (/^\s*\|.*\|\s*$/.test(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      const head = cells(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) rows.push(cells(lines[i++]));
      out.push(
        <div key={key++} className="overflow-x-auto rounded-[16px] border border-line">
          <table className="w-full min-w-[420px] border-collapse text-left text-[14px]">
            <thead className="bg-[#F7F8F7] text-[12px] font-bold text-faint"><tr>{head.map((h, j) => <th key={j} className="px-4 py-2.5 font-bold">{inline(h)}</th>)}</tr></thead>
            <tbody>{rows.map((r, j) => <tr key={j} className="border-t border-[#EEF0EE]">{r.map((c, k) => <td key={k} className="px-4 py-3 align-top">{inline(c)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      );
      continue;
    }
    // heading
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) { out.push(<p key={key++} className="text-[15px] font-extrabold">{inline(h[2])}</p>); i++; continue; }
    // lists
    if (/^\s*([-*•]|\d+[.)])\s+/.test(line)) {
      const ordered = /^\s*\d+[.)]/.test(line);
      const items: string[] = [];
      while (i < lines.length && /^\s*([-*•]|\d+[.)])\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*([-*•]|\d+[.)])\s+/, ""));
      const L = ordered ? "ol" : "ul";
      out.push(<L key={key++} className={`flex flex-col gap-1.5 pl-5 ${ordered ? "list-decimal" : "list-disc"} marker:text-faint`}>{items.map((t, j) => <li key={j}>{inline(t)}</li>)}</L>);
      continue;
    }
    // paragraph
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^\s*([-*•]|\d+[.)])\s+/.test(lines[i]) && !/^\s*\|.*\|\s*$/.test(lines[i]) && !/^#{1,4}\s/.test(lines[i])) para.push(lines[i++]);
    out.push(<p key={key++}>{para.map((p, j) => <Fragment key={j}>{j > 0 && <br />}{inline(p)}</Fragment>)}</p>);
  }
  return <div className="flex flex-col gap-3 text-[15px] leading-[1.65] text-ink">{out}</div>;
}

function cells(row: string) {
  return row.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
}

function inline(s: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)\s]+\)|https?:\/\/[^\s)]+)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(s))) {
    if (m.index > last) parts.push(s.slice(last, m.index));
    const t = m[0];
    if (t.startsWith("**")) parts.push(<b key={k++} className="font-bold">{t.slice(2, -2)}</b>);
    else if (t.startsWith("`")) parts.push(<code key={k++} className="rounded-md bg-field px-1.5 py-0.5 text-[13px]">{t.slice(1, -1)}</code>);
    else if (t.startsWith("[")) {
      const mm = t.match(/^\[([^\]]+)\]\((.+)\)$/)!;
      parts.push(<a key={k++} href={mm[2]} target="_blank" rel="noreferrer" className="font-semibold text-forest-700 underline underline-offset-2">{mm[1]}</a>);
    } else parts.push(<a key={k++} href={t} target="_blank" rel="noreferrer" className="break-all font-semibold text-forest-700 underline underline-offset-2">{t}</a>);
    last = m.index + t.length;
  }
  if (last < s.length) parts.push(s.slice(last));
  return parts;
}
