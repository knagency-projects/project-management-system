"use client";
import { motion } from "motion/react";
import { EASE } from "@/components/motion";

/** Every page in the app glides in: a short fade and lift each time you navigate. */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <motion.div className="flex flex-col gap-6" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE }}>
      {children}
    </motion.div>
  );
}
