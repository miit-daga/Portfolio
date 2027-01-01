"use client";
import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";
import { useMedia } from "@/lib/use-media";

export const Reveal = ({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) => {
  const shouldReduceMotion = useReducedMotion();
  // Only run the scroll-reveal on laptop-and-up. On smaller screens sections
  // stack into a tall single column, where `whileInView` can fail to fire and
  // leave a section stuck invisible/blank - so there we render it plainly.
  const isDesktop = useMedia("(min-width: 1024px)");

  if (!isDesktop || shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 60 }}
      whileInView={{ opacity: 1, y: 0 }}
      // Any part of it, a little way in from the edges. Not a share of the section:
      // a quarter of a tall one can be more than the whole screen, and then it
      // would never appear
      viewport={{ once: true, amount: "some", margin: "-12% 0px -12% 0px" }}
      transition={{
        duration: 0.8,
        ease: [0.21, 0.47, 0.32, 0.98],
        delay,
      }}
    >
      {children}
    </motion.div>
  );
};
