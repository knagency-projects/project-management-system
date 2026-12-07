"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * A thin bar across the top of the screen that starts the moment someone clicks a link
 * to another page and finishes when the new page arrives, so a click never looks ignored.
 */
export function TopProgress() {
  const path = usePathname();
  const search = useSearchParams();
  const [width, setWidth] = useState(0);
  const [visible, setVisible] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const start = () => {
    if (timer.current) clearInterval(timer.current);
    setVisible(true);
    setWidth(12);
    // Creep towards 90% so it keeps moving on slow connections without pretending to finish.
    timer.current = setInterval(() => setWidth((w) => (w < 90 ? w + (90 - w) * 0.08 : w)), 200);
  };

  // Finish when the URL changes (the new page has rendered).
  useEffect(() => {
    if (timer.current) clearInterval(timer.current);
    setWidth((w) => (w > 0 ? 100 : 0));
    const t = setTimeout(() => { setVisible(false); setWidth(0); }, 300);
    return () => clearTimeout(t);
  }, [path, search]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement).closest("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      start();
    };
    const onSubmit = (e: SubmitEvent) => {
      const form = e.target as HTMLFormElement;
      if (form.method?.toLowerCase() === "get" || form.getAttribute("action")?.startsWith("/")) start();
    };
    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
    return () => { document.removeEventListener("click", onClick, true); document.removeEventListener("submit", onSubmit, true); };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px]" style={{ opacity: visible ? 1 : 0, transition: "opacity .3s" }}>
      <div className="h-full rounded-r-full bg-forest-500 shadow-[0_0_10px_rgba(46,138,92,0.6)]" style={{ width: `${width}%`, transition: "width .25s ease-out" }} />
    </div>
  );
}
