"use client";
import { cn } from "@/utils/cn";
import { AnimatePresence, motion, useMotionValue, useMotionTemplate, useSpring, useTransform, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import { TerminalReel } from "./terminal-reel";
import { CardBackdrop } from "./card-backdrop";
import type { Reel } from "@/constants/project-reels";

export type ProjectItem = {
  title: string;
  description: string;
  link: string;
  languages?: Record<string, number>;
  /** Repo homepage, if set. Becomes a small npm / Colab / Live pill. */
  homepage?: string | null;
  /** Curated highlights get an index badge and a brighter border. */
  featured?: boolean;
  /** GitHub topics, shown as small tags under the description. */
  topics?: string[];
  /** Scripted terminal replay, featured cards only (constants/project-reels.ts). */
  reel?: Reel;
  /** A page of this site where the project can be tried (constants/projects.ts). */
  tryIt?: string;
};

// A repo's homepage becomes a labelled pill, named after where it points.
function linkPill(homepage?: string | null): { label: string; href: string } | null {
  if (!homepage) return null;
  try {
    const host = new URL(homepage).hostname.replace(/^www\./, "");
    if (host.endsWith("npmjs.com")) return { label: "npm", href: homepage };
    if (host.includes("colab.research.google")) return { label: "Colab", href: homepage };
    return { label: "Live", href: homepage };
  } catch {
    return null;
  }
}

export const HoverEffect = ({
  items,
  className,
  column = 3,
  groupId = "default",
  startIndex = 0,
}: {
  items: ProjectItem[];
  className?: string;
  /** 1 gives each card the full width, its reel beside the text (from md up). */
  column?: 1 | 2 | 3;
  /** Where the "featured · 01" numbering picks up, when the block spans two grids. */
  startIndex?: number;
  /** Scopes the shared-layout highlight. Two grids on one page must not
      collide on the same layoutId, or the highlight animates between them. */
  groupId?: string;
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const flexContainerClasses = cn("flex flex-wrap justify-center py-10", className);

  return (
    <div className={flexContainerClasses}>
      {items.map((item, idx) => (
        <TiltCard
          key={item?.link}
          item={item}
          idx={idx}
          hoveredIndex={hoveredIndex}
          setHoveredIndex={setHoveredIndex}
          column={column}
          groupId={groupId}
          number={startIndex + idx + 1}
        />
      ))}
    </div>
  );
};

// --- New Tilt Card Wrapper ---
const TiltCard = ({
  item,
  idx,
  hoveredIndex,
  setHoveredIndex,
  column,
  groupId,
  number,
}: {
  item: ProjectItem;
  idx: number;
  hoveredIndex: number | null;
  setHoveredIndex: (idx: number | null) => void;
  column: 1 | 2 | 3;
  groupId: string;
  number: number;
}) => {
  const wide = column === 1;
  const ref = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  const mouseXSpring = useSpring(x);
  const mouseYSpring = useSpring(y);

  const rotateX = useTransform(mouseYSpring, [-0.5, 0.5], wide ? ["4deg", "-4deg"] : ["10deg", "-10deg"]);
  const rotateY = useTransform(mouseXSpring, [-0.5, 0.5], wide ? ["-4deg", "4deg"] : ["-10deg", "10deg"]);
  // (no tilt under reduced motion; read after mount so the first render matches the server)
  const reduceMotion = useReducedMotion();
  const [reduceTilt, setReduceTilt] = useState(false);
  useEffect(() => setReduceTilt(!!reduceMotion), [reduceMotion]);

  // Specular glare that follows the cursor across the glass
  const sheenX = useTransform(mouseXSpring, [-0.5, 0.5], ["0%", "100%"]);
  const sheenY = useTransform(mouseYSpring, [-0.5, 0.5], ["0%", "100%"]);
  const sheen = useMotionTemplate`radial-gradient(260px circle at ${sheenX} ${sheenY}, rgba(255, 255, 255, 0.10), rgba(var(--accent-rgb, 45, 212, 191), 0.05) 45%, transparent 70%)`;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const xPct = mouseX / width - 0.5;
    const yPct = mouseY / height - 0.5;
    x.set(xPct);
    y.set(yPct);
  };

  const handleMouseLeave = () => {
    setHoveredIndex(null);
    x.set(0);
    y.set(0);
  };

  let itemResponsiveBasisClasses: string[];
  if (column === 3) {
    itemResponsiveBasisClasses = ["basis-full", "md:basis-1/2", "lg:basis-1/3"];
  } else if (wide) {
    itemResponsiveBasisClasses = ["basis-full"];
  } else {
    itemResponsiveBasisClasses = ["basis-full", "md:basis-1/2", "lg:basis-1/2"];
  }
  // min-w-0: a flex item's minimum width defaults to its content's, so one
  // card with a long unbreakable line grew past its third and wrapped alone
  const linkWrapperBaseClasses = ["relative", "group", "block", "p-2", "flex-shrink-0", "min-w-0", "perspective-1000"];

  return (
    <motion.div
      className={cn(linkWrapperBaseClasses, ...itemResponsiveBasisClasses)}
      style={{ perspective: 1000 }}
    >
      <CardBackdrop tilt={reduceTilt ? undefined : { rotateX, rotateY }} />
      <motion.div
        style={reduceTilt ? { transformStyle: "preserve-3d" } : { rotateX, rotateY, transformStyle: "preserve-3d" }}
        className="h-full w-full"
      >
        <div
          ref={ref}
          className="relative h-full w-full rounded-3xl"
          onMouseEnter={() => setHoveredIndex(idx)}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
        >
          <AnimatePresence>
            {hoveredIndex === idx && (
              <motion.span
                className="absolute inset-0 h-full w-full block rounded-3xl"
                layoutId={`hoverBackground-${groupId}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                style={{
                  transform: "translateZ(-10px)", // Push background slightly back
                  background:
                    "linear-gradient(to bottom right, rgba(var(--accent-rgb, 45, 212, 191), 0.2), rgba(var(--accent-rgb-2, 59, 130, 246), 0.16), rgba(var(--accent-rgb, 45, 212, 191), 0.08))",
                }}
              />
            )}
          </AnimatePresence>

          {/* Card Content with Lift. The repo's link lies under the whole card, which
              lets clicks through to it, so a card can hold a second link (tryIt) */}
          <div style={{ transform: "translateZ(20px)" }} className="pointer-events-none relative h-full">
            <Link
              href={item?.link}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${item.title} on GitHub`}
              className="pointer-events-auto absolute inset-0 z-10 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
            />
            <Card
              className="w-full h-full"
              isHovered={hoveredIndex === idx}
              languages={item.languages}
              featured={item.featured}
              number={number}
              wide={wide}
              homepage={item.homepage}
              topics={item.topics}
              reel={item.reel}
            >
              <CardTitle className={wide ? "text-2xl md:text-3xl" : undefined}>{item.title}</CardTitle>
              <CardDescription className={wide ? "mt-3 md:text-base" : undefined}>{item.description}</CardDescription>
              {item.tryIt && (
                <Link
                  href={item.tryIt}
                  className="pointer-events-auto mt-4 inline-flex min-h-10 items-center rounded-full border border-teal-300/50 bg-teal-300/10 px-4 text-sm font-semibold text-white transition-colors hover:border-teal-300 hover:bg-teal-300/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
                >
                  Try it in your browser
                </Link>
              )}
            </Card>
            {/* Cursor-tracked specular sheen */}
            <motion.div
              className="pointer-events-none absolute inset-0 z-30 rounded-2xl"
              style={{ background: sheen }}
              animate={{ opacity: hoveredIndex === idx ? 1 : 0 }}
              transition={{ duration: 0.3 }}
            />
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

export const Card = ({
  className,
  children,
  isHovered = false,
  languages,
  featured = false,
  number = 1,
  wide = false,
  homepage,
  topics,
  reel,
}: {
  className?: string;
  children: React.ReactNode;
  isHovered?: boolean;
  languages?: Record<string, number>;
  featured?: boolean;
  number?: number;
  /** Full width: the text on the left, the reel on the right. */
  wide?: boolean;
  homepage?: string | null;
  topics?: string[];
  reel?: Reel;
}) => {
  const langEntries = languages
    ? Object.entries(languages).sort(([, a], [, b]) => b - a)
    : [];
  const totalBytes = langEntries.reduce((sum, [, bytes]) => sum + bytes, 0);
  const pill = linkPill(homepage);

  return (
    <motion.div
      className={cn(
        "rounded-2xl h-full p-4 overflow-hidden relative z-20 meteor-border",
        isHovered && "meteor-active",
        className
      )}
      style={{
        background: "rgba(0, 0, 0, 0.6)",
        // Featured cards sit a touch brighter so the curated block reads as
        // deliberate without changing the grid geometry.
        boxShadow: featured ? "inset 0 0 0 1px rgba(255,255,255,0.06)" : undefined,
      }}
      animate={{
        scale: isHovered ? 1.02 : 1,
      }}
      transition={{
        duration: 0.25,
        ease: [0.25, 0.46, 0.45, 0.94],
      }}
    >
      <div className="relative z-50">
        <div className={cn("p-4", wide && reel && "md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:items-center md:gap-8")}>
          <div>
          {/* Featured index + live/npm link, both visible at rest */}
          {(featured || pill) && (
            <div className="mb-1 flex items-center justify-between gap-2">
              {featured ? (
                <span
                  className="font-mono text-[11px] uppercase tracking-[0.22em]"
                  style={{ color: "rgb(var(--accent-rgb, 45, 212, 191))" }}
                >
                  featured · {String(number).padStart(2, "0")}
                </span>
              ) : (
                <span />
              )}
              {pill && (
                <span className="rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 font-mono text-[11px] tracking-wide text-neutral-300">
                  {pill.label}
                </span>
              )}
            </div>
          )}
          {children}

          {/* GitHub topics: the repo's own tags, fetched all along but never shown */}
          {topics && topics.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-x-2 gap-y-1">
              {topics.slice(0, 4).map((t) => (
                <span
                  key={t}
                  className="font-mono text-[11px] tracking-tight"
                  style={{ color: "rgba(var(--accent-rgb, 45, 212, 191), 0.75)" }}
                >
                  #{t}
                </span>
              ))}
            </div>
          )}

          {/* (phones skip it here: the page is long, and the two lead cards have theirs) */}
          {reel && !wide && <TerminalReel reel={reel} className="max-md:hidden" />}

          {/* Top languages, readable without hovering. The animated breakdown
              below stays as the hover reward; on touch it never fired at all. */}
          {langEntries.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {langEntries.slice(0, 3).map(([lang]) => (
                <span
                  key={lang}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-zinc-400"
                >
                  <span
                    aria-hidden
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ background: langColor(lang) }}
                  />
                  {lang}
                </span>
              ))}
            </div>
          )}
          {/* (not on a wide card: growing under the cursor would push the reel about) */}
          {langEntries.length > 0 && !wide && (
            <motion.div
              className="mt-5 overflow-hidden"
              animate={{
                opacity: isHovered ? 1 : 0,
                height: isHovered ? "auto" : 0,
              }}
              initial={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
            >
              {/* Signal frequency header */}
              <div className="flex items-center gap-2 mb-2.5">
                <div
                  className="h-px flex-1"
                  style={{ background: "linear-gradient(90deg, rgba(var(--accent-rgb, 45, 212, 191), 0.4), transparent)" }}
                />
                <span
                  className="text-[11px] uppercase tracking-[0.2em] font-mono"
                  style={{ color: "rgba(var(--accent-rgb, 45, 212, 191), 0.7)" }}
                >
                  Signal Freq
                </span>
                <div
                  className="h-px flex-1"
                  style={{ background: "linear-gradient(270deg, rgba(var(--accent-rgb, 45, 212, 191), 0.4), transparent)" }}
                />
              </div>
              {/* Frequency rows */}
              <div className="flex flex-col gap-1.5">
                {langEntries.slice(0, 4).map(([lang, bytes], i) => {
                  const pct = (bytes / totalBytes) * 100;
                  const color = langColor(lang);
                  return (
                    <div key={lang} className="flex items-center gap-2">
                      <span className="text-[11px] font-mono text-zinc-500 w-[72px] truncate flex-shrink-0">
                        {lang}
                      </span>
                      {/* Signal bar track */}
                      <div className="flex-1 h-[6px] rounded-sm overflow-hidden relative"
                        style={{
                          background: "repeating-linear-gradient(90deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 2px, transparent 2px, transparent 4px)",
                        }}
                      >
                        {/* Filled signal bar */}
                        <motion.div
                          className="h-full rounded-sm relative"
                          initial={{ width: 0 }}
                          animate={{ width: isHovered ? `${Math.max(pct, 3)}%` : "0%" }}
                          transition={{ duration: 0.4, delay: i * 0.06, ease: "easeOut" }}
                          style={{
                            background: `linear-gradient(90deg, ${color}cc, ${color})`,
                            boxShadow: `0 0 8px ${color}80, 0 0 2px ${color}40`,
                          }}
                        />
                      </div>
                      <span className="text-[11px] font-mono text-zinc-500 w-[40px] text-right flex-shrink-0">
                        {pct.toFixed(1)}%
                      </span>
                    </div>
                  );
                })}
                {langEntries.length > 4 && (
                  <span className="text-[11px] font-mono text-zinc-400 text-right">
                    +{langEntries.length - 4} more
                  </span>
                )}
              </div>
            </motion.div>
          )}
          </div>
          {reel && wide && <TerminalReel reel={reel} className="md:mt-0" />}
        </div>
      </div>
    </motion.div>
  );
};

// GitHub-style language colors
const LANG_COLORS: Record<string, string> = {
  TypeScript: "#3178c6",
  JavaScript: "#f1e05a",
  Python: "#3572A5",
  Java: "#b07219",
  "C++": "#f34b7d",
  C: "#555555",
  "C#": "#178600",
  Go: "#00ADD8",
  Rust: "#dea584",
  Ruby: "#701516",
  PHP: "#4F5D95",
  Swift: "#F05138",
  Kotlin: "#A97BFF",
  Dart: "#00B4AB",
  HTML: "#e34c26",
  CSS: "#563d7c",
  SCSS: "#c6538c",
  Shell: "#89e051",
  Lua: "#000080",
  "Vim Script": "#199f4b",
  Dockerfile: "#384d54",
  "Jupyter Notebook": "#DA5B0B",
  Makefile: "#427819",
  Nix: "#7e7eff",
};

function langColor(lang: string): string {
  return LANG_COLORS[lang] || "#6e7681";
}

export const CardTitle = ({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) => {
  return (
    <h4
      className={cn(
        "font-display text-zinc-100 font-bold tracking-wide mt-4 group-hover:text-white transition-colors duration-300",
        className
      )}
    >
      {children}
    </h4>
  );
};

export const CardDescription = ({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) => {
  return (
    <p
      className={cn(
        "mt-8 text-zinc-400 tracking-wide leading-relaxed text-sm group-hover:text-zinc-300 transition-colors duration-300",
        className
      )}
    >
      {children}
    </p>
  );
};