"use client";
import { animate, motion, MotionConfig, useInView, useReducedMotionConfig, type Variants } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** The one easing curve and spring used everywhere, so all motion feels like one system. */
export const EASE = [0.22, 1, 0.36, 1] as const;
export const SPRING = { type: "spring", stiffness: 420, damping: 36, mass: 0.8 } as const;

export const MOTION_KEY = "kn-motion";
export type MotionPref = "device" | "always";

export function readMotionPref(): MotionPref {
  try { return localStorage.getItem(MOTION_KEY) === "always" ? "always" : "device"; } catch { return "device"; }
}
export function saveMotionPref(p: MotionPref) {
  try { localStorage.setItem(MOTION_KEY, p); } catch { /* storage blocked: the choice just won't stick */ }
  window.dispatchEvent(new Event(MOTION_KEY));
}

/**
 * By default, animation turns off for anyone whose device asks for reduced motion.
 * A person can choose "Always animate" in Settings; that choice is kept in this browser only.
 */
export function MotionRoot({ children }: { children: ReactNode }) {
  const [pref, setPref] = useState<MotionPref>("device");
  useEffect(() => {
    setPref(readMotionPref());
    const on = () => setPref(readMotionPref());
    window.addEventListener(MOTION_KEY, on);
    return () => window.removeEventListener(MOTION_KEY, on);
  }, []);
  return <MotionConfig reducedMotion={pref === "always" ? "never" : "user"}>{children}</MotionConfig>;
}

const listV: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.05, delayChildren: 0.04 } } };
const itemV: Variants = { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } } };

/** A grid or list whose children cascade in one after another. Pass the grid classes as className. */
export function Stagger({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <motion.div className={className} variants={listV} initial="hidden" animate="show">{children}</motion.div>;
}
export function StaggerItem({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <motion.div className={className} variants={itemV}>{children}</motion.div>;
}

/** Fades and lifts a block in once, when it first scrolls into view. */
export function Reveal({ children, className = "", delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }} transition={{ duration: 0.5, ease: EASE, delay }}>
      {children}
    </motion.div>
  );
}

/** Counts from 0 up to the value the first time it is seen. */
export function CountUp({ value, className = "" }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true });
  const reduce = useReducedMotionConfig();
  const [shown, setShown] = useState(reduce ? value : 0);
  useEffect(() => {
    if (!seen || reduce) { setShown(value); return; }
    const c = animate(0, value, { duration: 0.9, ease: EASE, onUpdate: (v) => setShown(Math.round(v)) });
    return () => c.stop();
  }, [seen, value, reduce]);
  return <span ref={ref} className={className}>{shown}</span>;
}

/** A progress bar that grows to its width on first view. */
export function GrowBar({ percent, className = "", color }: { percent: number; className?: string; color?: string }) {
  return (
    <motion.div className={className} style={color ? { background: color } : undefined} initial={{ width: 0 }} whileInView={{ width: `${percent}%` }} viewport={{ once: true }} transition={{ duration: 0.8, ease: EASE }} />
  );
}

/** The highlight behind the selected chip or tab. Give each group its own id and it slides between options. */
export function ActivePill({ id, className = "" }: { id: string; className?: string }) {
  return <motion.span layoutId={id} transition={SPRING} className={`absolute inset-0 -z-10 ${className}`} />;
}
