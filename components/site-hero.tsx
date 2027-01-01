"use client";
// The first screen after the entry, and what floats over every section: the first
// of the page's two chunks (components/home.tsx), so the hero doesn't wait for the
// sections below it (components/site-sections.tsx).
export { default as Hero } from "@/components/Hero";
export { warmHero } from "@/components/hero-warm";
export { FloatingNav } from "@/components/ui/floating-navbar";
export { AnimatedBackground } from "@/components/ui/animated-background";
export { ScrollProgress } from "@/components/ScrollProgress";
export { BackToTop } from "@/components/BackToTop";
export { MobileNotice } from "@/components/ui/mobile-notice";
export { FlightPath } from "@/components/ui/flight-path";
export { AmbientGlow } from "@/components/ui/ambient-glow";
/** Nothing to see: rendered with the page as sent, so the browser starts fetching this chunk at once. */
export const HeroChunk = () => null;
