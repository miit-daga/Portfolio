"use client";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { useRef, type ReactNode } from "react";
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

  // Always the same element: swapping it rebuilt everything inside, losing what
  // had been opened or typed there
  const ref = useRef<HTMLDivElement>(null);
  // Any part of it, a little way in from the edges. Not a share of the section:
  // a quarter of a tall one can be more than the whole screen, and then it
  // would never appear
  const seen = useInView(ref, { once: true, amount: "some", margin: "-12% 0px -12% 0px" });
  const reveals = isDesktop && !shouldReduceMotion;

  return (
    <motion.div
      ref={ref}
      className={className}
      initial={false}
      animate={
        reveals && !seen
          ? { opacity: 0, y: 60, transition: { duration: 0 } }
          : { opacity: 1, y: 0, transition: reveals ? { duration: 0.8, ease: [0.21, 0.47, 0.32, 0.98], delay } : { duration: 0 } }
      }
    >
      {children}
    </motion.div>
  );
};
