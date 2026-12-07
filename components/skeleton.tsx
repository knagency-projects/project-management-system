/** Grey placeholder shapes shown while a page loads. */
export function Sk({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse bg-[#E6E9E6] ${className.includes("rounded") ? "" : "rounded-xl"} ${className}`} />;
}

export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-6" role="status" aria-label="Loading">
      <div className="flex flex-col gap-3"><Sk className="h-9 w-64" /><Sk className="h-4 w-80 max-w-full" /></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => <div key={i} className="flex flex-col gap-4 rounded-[24px] bg-white p-6"><Sk className="h-4 w-28" /><Sk className="h-10 w-16" /><Sk className="h-3 w-36" /></div>)}
      </div>
      <div className="flex flex-col gap-4 rounded-[24px] bg-white p-6">
        <Sk className="h-5 w-40" />
        {[0, 1, 2, 3].map((i) => <div key={i} className="flex items-center gap-4 border-t border-line pt-4"><Sk className="h-10 w-10 rounded-full" /><div className="flex flex-1 flex-col gap-2"><Sk className="h-4 w-1/3" /><Sk className="h-3 w-1/2" /></div><Sk className="hidden h-6 w-24 rounded-full sm:block" /></div>)}
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="flex flex-col gap-5" role="status" aria-label="Loading">
      <div className="flex flex-col gap-3"><Sk className="h-4 w-24" /><Sk className="h-9 w-72 max-w-full" /><Sk className="h-4 w-56" /></div>
      <Sk className="h-2 w-full rounded-full" />
      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-4 rounded-[24px] bg-forest-700/90 p-6"><div className="h-3 w-24 animate-pulse rounded bg-white/25" /><div className="h-7 w-3/4 animate-pulse rounded bg-white/25" /><div className="h-11 w-full animate-pulse rounded-full bg-white/15" /></div>
          <div className="flex flex-col gap-4 rounded-[24px] bg-white p-6">{[0, 1, 2, 3].map((i) => <div key={i} className="flex items-center gap-3"><Sk className="h-6 w-6 rounded-md" /><Sk className="h-4 flex-1" /></div>)}</div>
        </div>
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-3 rounded-[24px] bg-white p-6"><div className="grid grid-cols-2 gap-3"><Sk className="h-20" /><Sk className="h-20" /></div><Sk className="h-4 w-full" /><Sk className="h-4 w-5/6" /></div>
          <div className="flex flex-col gap-3 rounded-[24px] bg-white p-6"><Sk className="h-5 w-28" /><Sk className="h-3 w-full rounded-full" /></div>
        </div>
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}

export function BoardSkeleton() {
  return (
    <div className="flex flex-col gap-6" role="status" aria-label="Loading">
      <div className="flex flex-col gap-3"><Sk className="h-9 w-48" /><Sk className="h-4 w-72 max-w-full" /></div>
      <div className="flex gap-2">{[0, 1, 2, 3].map((i) => <Sk key={i} className="h-9 w-28 rounded-full" />)}</div>
      <div className="flex gap-4 overflow-hidden">
        {[0, 1, 2, 3].map((c) => (
          <div key={c} className="flex w-[300px] shrink-0 flex-col gap-3.5"><Sk className="h-5 w-32" />
            {[0, 1].map((i) => <div key={i} className="flex flex-col gap-3 rounded-[20px] bg-white p-5"><Sk className="h-6 w-24 rounded-full" /><Sk className="h-5 w-3/4" /><Sk className="h-3 w-1/2" /><Sk className="h-12 w-full" /></div>)}
          </div>
        ))}
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
