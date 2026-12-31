"use client";
import { cn } from "@/utils/cn";
import { AnimatePresence, motion, useMotionValue, useMotionTemplate, useSpring, useTransform, useReducedMotion } from "framer-motion";
import { IconArrowUpRight } from "@tabler/icons-react";
import Link from "next/link";
import { useState, useRef, useId, useEffect } from "react";
import { VisualAbstract, type VisualAbstractKind } from "./visual-abstract";
import { PopCheck, SwapText } from "./copied-swap";
import { PAPER } from "./ink";
import { StarChart } from "./star-chart";

type PublicationItem = {
  title: string;
  description: string;
  link: string;
  type?: "journal" | "patent";
  venue?: string;
  status?: string;
  /** Animated diagram of the paper's idea, shown above the abstract. */
  visual?: VisualAbstractKind;
  /** A 20-second plain-English version, shown first. */
  tldr?: string;
  /** Ready-to-paste references, from the DOI's own metadata. */
  cite?: { bibtex: string; apa: string };
};

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers, or clipboard permission refused
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

// "Cite": BibTeX and APA, each copied with one tap. Clickable on top of the
// card's DOI overlay, like the abstract toggle
const CiteRow = ({ cite }: { cite: { bibtex: string; apa: string } }) => {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<"bibtex" | "apa" | null>(null);
  const copy = async (e: React.MouseEvent, kind: "bibtex" | "apa") => {
    e.stopPropagation();
    e.preventDefault();
    if (await copyText(cite[kind])) {
      setCopied(kind);
      window.setTimeout(() => setCopied((c) => (c === kind ? null : c)), 1800);
    }
  };
  const chip =
    "pointer-events-auto inline-flex min-h-8 items-center gap-1 rounded-[3px] border px-3 py-1 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9cc4e4]";
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        className={cn(chip, open ? "border-[#ece3cd] bg-[#ece3cd] text-[#101c2b]" : "border-[#ece3cd52] text-[#ece3cd] hover:border-[#ece3cd]")}
      >
        Cite
      </button>
      <AnimatePresence>
        {open &&
          (["bibtex", "apa"] as const).map((k, i) => (
            <motion.button
              key={k}
              type="button"
              onClick={(e) => copy(e, k)}
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0, transition: { delay: i * 0.05 } }}
              exit={{ opacity: 0, x: -6 }}
              title={`Copy the ${k === "bibtex" ? "BibTeX entry" : "APA reference"}`}
              className={cn(chip, copied === k ? "border-[#7fcf9f] text-[#7fcf9f]" : "border-[#ece3cd52] text-[#9cc4e4] hover:border-[#9cc4e4]")}
            >
              <SwapText id={copied === k ? "copied" : "label"} className="inline-flex items-center gap-1">
                {copied === k ? (
                  <>
                    copied <PopCheck className="h-3 w-3" />
                  </>
                ) : k === "bibtex" ? (
                  "BibTeX"
                ) : (
                  "APA"
                )}
              </SwapText>
            </motion.button>
          ))}
      </AnimatePresence>
    </span>
  );
};

// The journal's name across the top, as on a paper's first page, over a rule in its
// publisher's colour. Its name only: publishers' logos are theirs.
const PUBLISHER: [RegExp, string][] = [
  [/elsevier/i, "#e8833a"],
  [/nature/i, "#7fcf9f"],
  [/ieee/i, "#3f9bd4"],
  [/patent/i, "#9cc4e4"],
];

const Masthead = ({ venue, kind }: { venue: string; kind: string }) => {
  const [journal, publisher] = venue.split(" · ");
  return (
    <div className="border-b-2 pb-2.5 pr-[68px]" style={{ borderColor: PUBLISHER.find(([name]) => name.test(venue))?.[1] ?? "#ece3cd" }}>
      <p className="font-display text-[17px] font-bold leading-tight tracking-tight text-[#ece3cd]">{journal}</p>
      <p className="mt-0.5 text-[13px] text-[#93a1ad]">{publisher ? `${publisher}, ${kind}` : kind}</p>
    </div>
  );
};

export const HoverEffectPublications = ({
  items,
  className,
}: {
  items: PublicationItem[];
  className?: string;
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  return (
    <div className={cn("grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 py-10", className)}>
      {items.map((item, idx) => {
        const isLastItem = idx === items.length - 1;
        const isLonelyItem = isLastItem && items.length % 2 === 1;

        return (
          <TiltCard
            key={idx}
            item={item}
            idx={idx}
            isLonelyItem={isLonelyItem}
            hoveredIndex={hoveredIndex}
            setHoveredIndex={setHoveredIndex}
          />
        );
      })}
    </div>
  );
};

// Rubber-stamp style venue seal: double ring, circular caption, star core.
// Gold foil for journals, silver-blue for patents; brighter under the pointer.
const VenueSeal = ({ isPatent, isHovered }: { isPatent: boolean; isHovered: boolean }) => {
  const arcId = `seal-arc-${useId().replace(/[^a-zA-Z0-9-]/g, "")}`;
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute right-5 top-4 z-30 h-[70px] w-[70px] -rotate-12 transition-opacity duration-300"
      style={{ opacity: isHovered ? 0.95 : 0.72, color: isPatent ? "#9cc4e4" : "#e2b04a" }}
    >
      <svg viewBox="0 0 64 64" className="h-full w-full">
        <defs>
          <path id={arcId} d="M 32 32 m -21 0 a 21 21 0 1 1 42 0 a 21 21 0 1 1 -42 0" />
        </defs>
        <circle cx="32" cy="32" r="30" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.9" />
        <circle cx="32" cy="32" r="27.5" fill="none" stroke="currentColor" strokeWidth="0.75" opacity="0.55" />
        <circle cx="32" cy="32" r="14" fill="none" stroke="currentColor" strokeWidth="0.75" opacity="0.55" />
        <text fill="currentColor" fontSize="5" letterSpacing="0.9" fontFamily="ui-monospace, SFMono-Regular, monospace">
          <textPath href={`#${arcId}`}>
            {isPatent ? "PATENT PUBLISHED · INDIAN IP OFFICE · " : "PEER REVIEWED · SCOPUS INDEXED · "}
          </textPath>
        </text>
        <path d="M32 25 l2 5 5 2 -5 2 -2 5 -2-5 -5-2 5-2 Z" fill="currentColor" opacity="0.8" />
      </svg>
    </div>
  );
};

const TiltCard = ({
  item,
  idx,
  isLonelyItem,
  hoveredIndex,
  setHoveredIndex,
}: {
  item: PublicationItem;
  idx: number;
  isLonelyItem: boolean;
  hoveredIndex: number | null;
  setHoveredIndex: (idx: number | null) => void;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const hasValidLink = item?.link && item.link.trim() !== "";
  const isPatent = item.type === "patent";
  // With a visual abstract the prose collapses to a teaser behind a toggle
  const [expanded, setExpanded] = useState(false);
  const collapsible = !!item.visual;
  // The plain-English version first; the abstract a tap away
  const [plain, setPlain] = useState(!!item.tldr);
  // (its own id per card, so each card's pill glides only between its own two)
  const pillId = useId();
  // On phones the summary shows its first lines, the rest a tap away
  const [allTldr, setAllTldr] = useState(false);

  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const mouseXSpring = useSpring(x);
  const mouseYSpring = useSpring(y);
  // (gentle up and down: these cards are tall, and at 10deg the buttons at the foot
  // slid out from under the pointer, onto the DOI link)
  const rotateX = useTransform(mouseYSpring, [-0.5, 0.5], ["3deg", "-3deg"]);
  const rotateY = useTransform(mouseXSpring, [-0.5, 0.5], ["-10deg", "10deg"]);
  // (no tilt under reduced motion; read after mount so the first render matches the server)
  const reduceMotion = useReducedMotion();
  const [reduceTilt, setReduceTilt] = useState(false);
  useEffect(() => setReduceTilt(!!reduceMotion), [reduceMotion]);

  // Specular glare that follows the cursor across the glass
  const sheenX = useTransform(mouseXSpring, [-0.5, 0.5], ["0%", "100%"]);
  const sheenY = useTransform(mouseYSpring, [-0.5, 0.5], ["0%", "100%"]);
  const sheen = useMotionTemplate`radial-gradient(260px circle at ${sheenX} ${sheenY}, rgba(255, 255, 255, 0.5), rgba(255, 255, 255, 0.14) 45%, transparent 70%)`;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!ref.current) return;
    // Hold still while a paper's demo is being used
    if ((e.target as Element).closest?.("[data-no-tilt]")) {
      x.set(0);
      y.set(0);
      return;
    }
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

  const Content = (
    <>
      {/* Over the DOI link that covers the card, but passing presses through to it:
          only its own buttons take them */}
      <div style={{ transform: "translateZ(20px)" }} className={cn("relative z-20 h-full", hasValidLink && "pointer-events-none")}>
        {/* With a DOI the whole card is covered by a link (rendered below), so
            the card itself lets clicks fall through to it; only the abstract
            toggle opts back in. */}
        <Card className={cn("w-full h-full", hasValidLink && "pointer-events-none")} isHovered={hoveredIndex === idx} variant="paper" chart={item.title}>
          {/* For the command palette's search (command-menu.tsx): the full
              abstract and summary, whichever is on screen */}
          <span hidden data-search={`${item.venue ?? ""} ${item.description} ${item.tldr ?? ""} ${isPatent ? "patent published filed" : "peer reviewed scopus indexed journal paper research"}`} />
          <Masthead venue={item.venue ?? "Paper"} kind={isPatent ? "patent" : "journal article"} />

          <CardTitle className="mt-5 text-[19px] leading-snug tracking-tight text-[#ece3cd] group-hover:text-[#ece3cd]">{item.title}</CardTitle>
          {item.visual && <VisualAbstract kind={item.visual} />}
          {item.tldr && (
            <div className="pointer-events-auto mt-5 inline-flex w-fit gap-5 text-sm">
              {([["plain", "In 20 seconds"], ["abstract", "Abstract"]] as const).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={(k === "plain") === plain}
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    setPlain(k === "plain");
                  }}
                  className={cn(
                    "relative min-h-8 pb-1 font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9cc4e4]",
                    (k === "plain") === plain ? "text-[#ece3cd]" : "text-[#93a1ad] hover:text-[#ece3cd]"
                  )}
                >
                  {/* the line under it glides to the chosen side (a "lead" spring) */}
                  {(k === "plain") === plain && (
                    <motion.span
                      layoutId={`pub-view-${pillId}`}
                      aria-hidden
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-[#ece3cd]"
                      transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 620, damping: 36 }}
                    />
                  )}
                  {label}
                </button>
              ))}
            </div>
          )}
          {item.tldr && plain ? (
            <>
              <CardDescription className={cn("mt-2.5 text-[15px] tracking-normal text-[#d5dade] group-hover:text-[#d5dade]", !allTldr && "max-md:line-clamp-4")}>{item.tldr}</CardDescription>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setAllTldr((v) => !v);
                }}
                aria-expanded={allTldr}
                className="pointer-events-auto relative z-20 -ml-1 mt-1 inline-flex min-h-9 w-fit items-center gap-1.5 px-1 text-sm font-semibold text-[#9cc4e4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9cc4e4] md:hidden"
              >
                {allTldr ? "Show less" : "Read more"}
                <span aria-hidden className={cn("transition-transform duration-300", allTldr && "rotate-180")}>↓</span>
              </button>
            </>
          ) : collapsible ? (
            // The collapsed teaser is itself a target: clicking it opens the
            // abstract instead of falling through to the DOI overlay, which is
            // what a click just missing the toggle used to do
            <div
              onClick={() => !expanded && setExpanded(true)}
              className={cn("pointer-events-auto relative", !expanded && "cursor-pointer")}
            >
              <CardDescription className={cn("mt-2.5 text-[15px] tracking-normal text-[#d5dade] group-hover:text-[#d5dade]", !expanded && "line-clamp-3")}>
                {item.description}
              </CardDescription>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setExpanded((v) => !v);
                }}
                aria-expanded={expanded}
                className="mt-3 inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-[#9cc4e4] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9cc4e4] md:min-h-8"
              >
                {expanded ? "Show less" : "Read abstract"}
                <span aria-hidden className={cn("transition-transform duration-300", expanded && "rotate-180")}>↓</span>
              </button>
            </div>
          ) : (
            <CardDescription>{item.description}</CardDescription>
          )}

          {/* Footer: DOI link affordance or filed-status chip */}
          <div className="mt-auto pt-6">
            {hasValidLink ? (
              <span className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-[#9cc4e4] underline-offset-4 group-hover:underline">
                  Read the paper <IconArrowUpRight className="h-3.5 w-3.5" />
                </span>
                {item.cite && <CiteRow cite={item.cite} />}
              </span>
            ) : (
              <span className="text-sm font-semibold text-[#9cc4e4]">
                {item.status ?? "Published"}
              </span>
            )}
          </div>
        </Card>
        {/* Venue seal stamped over the card's top-right corner */}
        <VenueSeal isPatent={isPatent} isHovered={hoveredIndex === idx} />
        {/* Cursor-tracked specular sheen */}
        <motion.div
          className="pointer-events-none absolute inset-0 z-30 rounded-[4px] mix-blend-soft-light"
          style={{ background: sheen }}
          animate={{ opacity: hoveredIndex === idx ? 1 : 0 }}
          transition={{ duration: 0.3 }}
        />
      </div>
    </>
  );

  const wrapperClass = cn(
    "relative group block p-2 h-full perspective-1000",
    isLonelyItem ? "md:w-1/2 lg:w-1/2" : "w-full",
    isLonelyItem && "md:col-span-2 md:justify-self-center lg:col-span-2 lg:justify-self-center"
  );

  return (
    <motion.div
      className={wrapperClass}
      style={{ perspective: 1000 }}
    >
      <motion.div
        ref={ref}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onMouseEnter={() => setHoveredIndex(idx)}
        style={reduceTilt ? { transformStyle: "preserve-3d" } : { rotateX, rotateY, transformStyle: "preserve-3d" }}
        className="h-full w-full"
      >
        {hasValidLink ? (
          <div className="relative h-full w-full block">
            {Content}
            <Link
              href={item.link}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${item.title} (opens the DOI)`}
              className="absolute inset-0 z-10 rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e3cfa4] focus-visible:ring-offset-2 focus-visible:ring-offset-black"
            />
          </div>
        ) : (
          <div className="h-full w-full block">
            {Content}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
};

const SHEET = {
  background: `linear-gradient(160deg, rgba(156,196,228,0.11), rgba(156,196,228,0) 45%, rgba(0,0,0,0.2)), ${PAPER}`,
  boxShadow: "inset 0 0 0 1px rgba(236,227,205,0.16), 0 1px 0 #2c3f54, 0 3px 0 -1px #14222f, 0 4px 0 -1px #2a3c50, 0 6px 0 -2px #111d29, 0 7px 0 -2px #263749, 0 26px 44px -14px rgba(0,0,0,0.8)",
};

export const Card = ({
  className,
  children,
  isHovered = false,
  variant = "default",
  chart,
}: {
  className?: string;
  children: React.ReactNode;
  isHovered?: boolean;
  // "default": the spinning border (Achievements). "paper": a page of a star atlas, with
  // the pages under it showing at the foot (Publications)
  variant?: "default" | "paper";
  /** Whose corner of the sky is printed on the sheet. */
  chart?: string;
}) => {
  return (
    <motion.div
      className={cn(
        "h-full p-4 overflow-hidden relative z-20",
        variant === "default" ? "rounded-2xl" : "rounded-[4px] text-[#ece3cd]",
        variant === "default" && "meteor-border",
        variant === "default" && isHovered && "meteor-active",
        className
      )}
      style={variant === "default" ? { background: "rgba(0, 0, 0, 0.6)" } : SHEET}
      animate={{
        scale: isHovered ? 1.02 : 1,
      }}
      transition={{
        duration: 0.25,
        ease: [0.25, 0.46, 0.45, 0.94],
      }}
    >
      {chart && <StarChart seed={chart} />}
      {/* A full-height column, so a card's foot (mt-auto) lines up with its neighbour's */}
      <div className="relative z-50 h-full">
        <div className="flex h-full flex-col p-4">{children}</div>
      </div>
    </motion.div>
  );
};
export const CardTitle = ({ className, children }: { className?: string; children: React.ReactNode }) => {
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

export const CardDescription = ({ className, children }: { className?: string; children: React.ReactNode }) => {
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