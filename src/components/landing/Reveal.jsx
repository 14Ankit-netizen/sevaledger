import React from "react";
import { motion, useReducedMotion } from "framer-motion";

// Subtle one-shot entrance for landing sections. Respects reduced-motion.
export default function Reveal({ children, delay = 0, className }) {
  const reduce = useReducedMotion();

  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}