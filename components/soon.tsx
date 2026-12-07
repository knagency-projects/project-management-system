import { Btn, Icon } from "./ui";
export function Soon({ icon, title, text, points }: { icon: string; title: string; text: string; points: string[] }) {
  return (
    <section className="relative overflow-hidden rounded-[28px] bg-forest-900 p-7 text-white sm:p-10">
      <div className="dots-bg pointer-events-none absolute inset-0 opacity-20" />
      <div className="relative flex max-w-xl flex-col gap-5">
        <span className="inline-flex w-fit items-center gap-2 rounded-full bg-lime px-3 py-1 text-xs font-bold text-forest-900">Coming soon</span>
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-[18px] bg-white/10 text-lime"><Icon name={icon} size={26} /></span>
        <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">{title}</h1>
        <p className="text-[15px] leading-relaxed text-forest-100">{text}</p>
        <ul className="flex flex-col gap-2.5">{points.map((p) => <li key={p} className="flex items-center gap-2.5 text-sm"><span className="text-lime"><Icon name="check" size={16} stroke={2.4} /></span>{p}</li>)}</ul>
        <Btn href="/projects" kind="secondary" className="w-fit">Back to projects</Btn>
      </div>
    </section>
  );
}
