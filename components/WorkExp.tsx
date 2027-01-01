"use client";
import React, { useState, useRef } from "react";
import { Timeline } from "./ui/timeline";
import Heading from "./Heading";
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform, useReducedMotion } from "framer-motion";
import { IconChevronDown } from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { accentVars, getSection } from "@/constants/sections";
import Image from "next/image";
import { HowIShip } from "./ui/how-i-ship";

const WORKEX = getSection("workex");

// The impact numbers used to be buried mid-paragraph in the expanded body,
// where nobody reads them. Surfaced here as scannable chips.
const MetricChips = ({ metrics }: { metrics: string[] }) => (
  <div className="mt-3 flex flex-wrap gap-1.5">
    {metrics.map((m) => (
      <span
        key={m}
        className="rounded-md border px-2 py-0.5 font-mono text-[11px] tabular-nums tracking-tight"
        style={{
          borderColor: `rgba(${WORKEX.rgb.join(",")}, 0.35)`,
          background: `rgba(${WORKEX.rgb.join(",")}, 0.08)`,
          color: WORKEX.light,
        }}
      >
        {m}
      </span>
    ))}
  </div>
);

// --- 3D Tilt Card Logic ---
const ExperienceCard = ({
  company,
  role,
  place,
  points,
  metrics,
  patch,
  quote,
  children,
}: {
  company: string;
  role: string;
  /** Where it was. When it was is the timeline's own label, beside the card. */
  place: string;
  points: string[];
  metrics?: string[];
  /** Mission patch artwork in public/patches, shown beside the company name. */
  patch?: string;
  /** What someone there wrote about the work, word for word. */
  quote?: { text: string; by: string };
  children: React.ReactNode;
}) => {
  const [isOpen, setIsOpen] = useState(false);

  // 3D Tilt State
  const ref = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  const mouseXSpring = useSpring(x);
  const mouseYSpring = useSpring(y);

  const rotateX = useTransform(mouseYSpring, [-0.5, 0.5], ["7deg", "-7deg"]);
  const rotateY = useTransform(mouseXSpring, [-0.5, 0.5], ["-7deg", "7deg"]);

  const reduceMotion = useReducedMotion();

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!ref.current || reduceMotion) return;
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
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      ref={ref}
      role="button"
      tabIndex={0}
      aria-expanded={isOpen}
      onClick={() => setIsOpen(!isOpen)}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
        e.preventDefault(); // (Space would scroll the page)
        setIsOpen(!isOpen);
      }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        rotateY,
        rotateX,
        // (on the card itself, or the tilt has no depth)
        transformPerspective: 1000,
        transformStyle: "preserve-3d",
      }}
      className={cn(
        "group relative overflow-hidden rounded-xl bg-neutral-950/80 transition-colors duration-300 hover:bg-neutral-900/85 p-5 md:p-6 meteor-border",
        isOpen ? "bg-neutral-900/60 meteor-active" : ""
      )}
    >
      {/* Content Container with slight Z lift for depth */}
      <div style={{ transform: "translateZ(20px)" }}>
        <div className="flex flex-col gap-2">
          <div className="flex justify-between items-start gap-3">
            {/* Patch stacks above the name on phones, where sitting beside it
                squeezed the title and date into a narrow column */}
            <div className="flex flex-col items-start gap-3 sm:flex-row md:gap-4">
              {patch && (
                // Sewn on at a slight angle; straightens up when the card is hovered
                <Image
                  src={patch}
                  alt=""
                  aria-hidden
                  width={56}
                  height={56}
                  unoptimized
                  className="h-11 w-11 flex-shrink-0 -rotate-6 drop-shadow-[0_4px_8px_rgba(0,0,0,0.5)] transition-transform duration-500 group-hover:rotate-0 group-hover:scale-105 md:h-14 md:w-14"
                />
              )}
              <div>
              <h3 className="font-display text-xl md:text-2xl font-bold text-white group-hover:text-[color:var(--workex-light)] transition-colors">
                {company}
              </h3>
              <p className="text-md md:text-lg font-medium text-neutral-400">
                {role}
              </p>
              <p className="text-sm font-mono text-neutral-400 mt-1">{place}</p>
              </div>
            </div>

            <motion.div
              animate={{ rotate: isOpen ? 180 : 0 }}
              transition={{ duration: 0.3 }}
              className="p-1 rounded-full bg-white/5 group-hover:bg-white/10 text-neutral-300"
            >
              <IconChevronDown size={20} />
            </motion.div>
          </div>

          {metrics && metrics.length > 0 && <MetricChips metrics={metrics} />}

          <ul className="mt-3 space-y-2">
            {points.map((point, idx) => (
              <li key={idx} className="flex items-start gap-2 text-sm md:text-base text-neutral-300">
                <span
                  className="mt-2 h-1.5 w-1.5 min-w-[6px] rounded-full"
                  style={{ background: `rgba(${WORKEX.rgb.join(",")}, 0.7)` }}
                />
                <span>{point}</span>
              </li>
            ))}
          </ul>

          {quote && (
            <figure className="mt-4 border-l-2 pl-4" style={{ borderColor: `rgba(${WORKEX.rgb.join(",")}, 0.6)` }}>
              <blockquote className="text-sm italic leading-relaxed text-neutral-200 md:text-base">&ldquo;{quote.text}&rdquo;</blockquote>
              <figcaption className="mt-1.5 text-xs text-neutral-400 md:text-sm">{quote.by}</figcaption>
            </figure>
          )}
        </div>

        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3, ease: "easeInOut" }}
              className="overflow-hidden"
            >
              <div className="pt-6 border-t border-white/10 mt-4 space-y-4 text-sm md:text-base text-neutral-300 leading-relaxed">
                {children}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {!isOpen && (
        <div
          className="absolute bottom-0 left-0 w-full h-1 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
          style={{ background: `linear-gradient(90deg, transparent, rgba(${WORKEX.rgb.join(",")}, 0.5), transparent)` }}
        />
      )}
    </motion.div>
  );
};

export function WorkExp() {
  const data = [
    {
      title: "June 2026 – Present",
      content: (
        <ExperienceCard
          company="Talendy Holdings (via Tech Japan Lab)"
          patch="/patches/talendy.svg"
          role="Software Development Engineer, Team Lead"
          place="Remote"
          points={[
            "Lead a team on multiple client projects: own the architecture and technical decisions, review the team's code, and plan delivery with the project manager.",
            "Build and ship full-stack features across internal products and client projects, from spec and design through to production.",
            "Debug production issues and tighten performance and stability.",
          ]}
        >
          <p>
            Full-time Software Development Engineer (remote), leading a team on multiple client projects: owning the architecture and technical decisions, writing design notes before larger features, reviewing the team's code, and planning delivery with the project manager.
          </p>
          <p>
            Also building and shipping full-stack features across internal products and client projects, from specification and design through to production deployment, resolving production issues, and steadily improving performance and stability.
          </p>
        </ExperienceCard>
      ),
    },
    {
      title: "Oct 2025 – May 2026",
      content: (
        <ExperienceCard
          company="Akatsuki AI Technologies"
          patch="/patches/akatsuki.svg"
          role="Full Stack Engineering Intern"
          place="Remote"
          points={[
            "Selected for the CAIO Technical Unit; supported technical research and system design under the CAIO's supervision.",
            "Led a team and coordinated development efforts alongside senior engineers.",
            "Drove end-to-end feature development and aligned technical decisions across internal initiatives.",
          ]}
        >
          <p>
            Worked as a Full Stack Engineering Intern at Akatsuki AI Technologies, directly assigned to the CAIO Technical Unit. Internally selected to support technical research, system design, and project-level planning under the CAIO's supervision.
          </p>
          <p>
            Led a team and coordinated development efforts while working alongside senior engineers. Responsible for driving end-to-end feature development, aligning technical decisions, and ensuring timely execution across internal initiatives.
          </p>
          <p>
            Responsibilities also included improving system reliability, contributing to architectural discussions, conducting technical investigations, documenting engineering processes, and supporting internal project management activities.
          </p>
        </ExperienceCard>
      ),
    },
    {
      title: "May 2025 – July 2025",
      content: (
        <ExperienceCard
          company="Tata Power"
          patch="/patches/tata-power.svg"
          role="Project Intern"
          place="Mumbai, India"
          points={[
            "Modernized operational data systems for 3 major plants (Maithon, PPGCL, Jojobera) using AWS & PostgreSQL.",
            "Reduced pipeline processing time from 6 mins to <30 seconds using caching & optimization.",
            "Fixed critical data discrepancies across 80+ units by resolving UTC/IST bugs.",
          ]}
          metrics={["6 min \u2192 30 s", "35 s \u2192 <5 s", "80+ units fixed", "-40% response lag"]}
          quote={{
            text: "He approached each challenge with initiative and focus, and demonstrated clear thinking even under tight timelines.",
            by: "From the recommendation letter by his supervisor, an Analytics Solution Architect",
          }}
        >
          <p>
            Improved the reliability and performance of operational data systems across Tata Power’s Maithon, PPGCL, and Jojobera plants by automating daily logging workflows and modernizing backend infrastructure. Replaced manual CSV-based processes with a cloud-hosted PostgreSQL database, orchestrated using AWS Step Functions and scheduled cron jobs. This made data collection for blower states and temperature violations more consistent and easier to maintain. Fixed critical data issues, including a UTC to IST time conversion bug and incorrect API usage, which had caused discrepancies across over 80 units. These fixes helped restore accuracy in real-time dashboards and improved trust in key operational metrics.
          </p>
          <p>
            Focused on speeding up pipelines and dashboards that were slowing down decision-making. Reduced a core processing pipeline’s runtime from six minutes to under thirty seconds and cut dashboard response times from about thirty-five seconds to under five. Achieved this through caching, endpoint optimization, and pushing heavy aggregation work into the database after identifying missing indexes. Built a real-time mill runtime tracking system with reliable job execution by isolating the scheduler in a dedicated thread. Also restructured legacy services into a modular, asynchronous design, which improved scalability and reduced response lag by forty percent.
          </p>
          <p>
            Moved an existing time-series forecasting model for anomaly detection into the upgraded codebase and kept it working after the migration. Also built a new suite of diagnostic APIs for LRSB health tracking, including caution flags and historical inactivity reports, which enabled a shift toward predictive maintenance and improved system visibility for plant operators.
          </p>
        </ExperienceCard>
      ),
    },
    {
      title: "March 2025 – June 2025",
      content: (
        <ExperienceCard
          company="TechWire Studio"
          patch="/patches/techwire.svg"
          role="Full Stack Developer Intern"
          place="Remote"
          points={[
            "Built backend for 'Xceed Electronics' handling 1000+ monthly inventory & order actions.",
            "Optimized API workflows to reduce backend latency by over 40%.",
            "Developed a headless SaaS inventory platform featuring bulk asynchronous S3 uploads.",
          ]}
          metrics={["1,000+ actions/mo", "-40% latency"]}
        >
          <p>
            Developed backend systems for several company projects. Led the build of a business management platform for Xceed Electronics with real-time in-house inventory tracking, order enquiry processing, and secure, role-based admin operations. The platform also integrated the Waldom API to source and manage an extended range of products. Optimized API workflows to reduce backend latency by over 40%. Deployed the application on AWS to ensure scalability and reliability. The system currently handles over 1,000 inventory and order-related actions per month.
          </p>
          <p>
            Led the backend for a headless SaaS inventory and ordering platform. Orders run in transactions, so inventory stays exact across products with multiple variants. Firebase JWT gives administrators and clients separate permissions. AWS S3 handles single image uploads from product forms and asynchronous bulk uploads of ZIP archives, which process the images and produce CSV reports. The API accepts readable identifiers such as product size, which keeps the ordering portal's frontend simple.
          </p>
        </ExperienceCard>
      ),
    },
    {
      title: "Sep 2024 – Jan 2025",
      content: (
        <ExperienceCard
          company="Seculinx"
          patch="/patches/seculinx.svg"
          role="SDE Intern"
          place="Vellore, India"
          points={[
            "Built the website and backend API for a smart home automation startup.",
            "Improved load times by 35% through SEO strategies and UI component optimization.",
            "Integrated real-time product features into the site.",
          ]}
          metrics={["-35% load time"]}
        >
          <p>
            Built the website and backend API for Seculinx, a smart home automation startup. The site was SEO-optimized and presented its home systems and energy-efficient automation.
          </p>
          <p>
            Built responsive UI components and real-time product features, and cut load times by 35%.
          </p>
        </ExperienceCard>
      ),
    },
  ];

  return (
    <div
      className="relative w-full overflow-clip py-16"
      id="workex"
      style={{ ...accentVars(WORKEX), "--workex-light": WORKEX.light } as React.CSSProperties}
    >
      <Heading section="workex" />
      <Timeline data={data} accent={WORKEX} />
      <HowIShip />
    </div>
  );
}