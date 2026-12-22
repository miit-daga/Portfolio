"use client"
import { useState, type ComponentType, type CSSProperties } from "react"
import { motion, useReducedMotion, type Variants } from "framer-motion"
import { IconCode, IconStack2, IconDatabase, IconTools } from "@tabler/icons-react"
import Heading from "./Heading"
import { HoverEffectAchievements } from "./ui/card-hover-effect-achievements"
import { SKILL_ICONS } from "./ui/skill-icons"
import { accentVars, getSection } from "@/constants/sections"
import { FALLBACK_USAGE, SKILL_USAGE } from "@/constants/skill-usage"

const SECTION = getSection("skills-achievements")
const RGB = SECTION.rgb.join(",")

const skillsData = {
    "Languages": ["JavaScript", "TypeScript", "Java", "Python", "C", "C++", "HTML", "CSS", "SQL"],
    "Libraries/Frameworks": ["NodeJS", "ExpressJS", "FastAPI", "ReactJS", "NextJS", "Bootstrap", "Chakra UI"],
    "Databases": ["MongoDB", "MySQL", "PostgreSQL", "Redis", "Firebase", "BigQuery"],
    "Other Tools & Platforms": ["Git", "Postman", "Playwright", "AWS", "GCP", "Nginx", "VS Code", "Render", "Vercel", "Netlify"],
};

const CATEGORY_ICONS: Record<string, ComponentType<{ className?: string; stroke?: number; style?: CSSProperties }>> = {
    "Languages": IconCode,
    "Libraries/Frameworks": IconStack2,
    "Databases": IconDatabase,
    "Other Tools & Platforms": IconTools,
};

const achievementsData = [
    {
        place: 2,
        eyebrow: "2nd of 75 teams · Yantra 2025",
        title: "Synapse Hackathon",
        description: "Developed the backend for a tool that automates the MoCA cognitive test, enabling at-home assessment for dementia patients.",
        link: "https://drive.google.com/file/d/1Vlum8GZOXLz00Fti1dgI3qeT8yNSUB4J/view",
    },
    {
        place: 2,
        eyebrow: "2nd of 50 teams · GraVITas 2024",
        title: "Hackovation Hackathon",
        description: "Engineered the backend for a high-volume emergency system that auto-prioritizes calls by severity and dispatches the nearest response teams.",
        link: "https://drive.google.com/file/d/1MxDTGQdqa6crxf11ZEfn_Q_KUPHDnYSX/view",
    },
    {
        eyebrow: "Certification · CLF-C02",
        title: "AWS Certified Cloud Practitioner",
        description: "Amazon's foundation exam on its cloud: the core services, security, architecture and pricing.",
        link: "https://www.credly.com/badges/9d8bff6b-df69-43ef-abb6-152499c0247f/",
    },
];

// Four subsystem consoles instead of one flat wall of 35 identical chips.
// The old layout was the least characterful block on a page full of orbiting
// planets; this gives the section a shape without hurting scannability.
function SystemPanel({
    category,
    skills,
    index,
}: {
    category: string;
    skills: string[];
    index: number;
}) {
    const CategoryIcon = CATEGORY_ICONS[category];
    const reduce = useReducedMotion();
    // Skill whose trail the readout is showing (hover, focus or tap)
    const [active, setActive] = useState<string | null>(null);
    const trail = active ? SKILL_USAGE[active] ?? FALLBACK_USAGE : undefined;

    const container: Variants = {
        hidden: {},
        show: { transition: { staggerChildren: 0.03, delayChildren: 0.05 } },
    };
    const chip: Variants = {
        hidden: { opacity: 0, y: reduce ? 0 : 8 },
        show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: "easeOut" } },
    };

    return (
        <motion.section
            initial={{ opacity: 0, y: reduce ? 0 : 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.5, delay: index * 0.08, ease: "easeOut" }}
            className="group relative overflow-hidden rounded-2xl border bg-neutral-950/50 backdrop-blur-sm transition-colors duration-300"
            style={{ borderColor: `rgba(${RGB}, 0.22)` }}
        >
            {/* Console header strip */}
            <header
                className="flex items-center gap-2.5 border-b px-4 py-2.5"
                style={{
                    borderColor: `rgba(${RGB}, 0.18)`,
                    background: `linear-gradient(90deg, rgba(${RGB}, 0.10), transparent)`,
                }}
            >
                {CategoryIcon && (
                    <CategoryIcon
                        className="h-4 w-4 flex-shrink-0"
                        stroke={1.7}
                        style={{ color: SECTION.hex }}
                    />
                )}
                <h3 className="font-display flex-1 text-sm font-bold uppercase tracking-[0.14em] text-neutral-200 md:text-base">
                    {category}
                </h3>
                <span
                    className="font-mono text-[11px] uppercase tracking-[0.25em]"
                    style={{ color: `rgba(${RGB}, 0.75)` }}
                >
                    sys·0{index + 1}
                </span>
                <span className="font-mono text-[11px] text-neutral-400">
                    {String(skills.length).padStart(2, "0")}
                </span>
            </header>

            <motion.ul
                className="flex flex-wrap gap-x-4 gap-y-2.5 px-4 py-4"
                variants={container}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true, margin: "-40px" }}
            >
                {skills.map((skill) => {
                    const meta = SKILL_ICONS[skill];
                    const Icon = meta?.Icon as
                        | ComponentType<{ className?: string; style?: CSSProperties }>
                        | undefined;
                    return (
                        <motion.li
                            key={skill}
                            variants={chip}
                            tabIndex={0}
                            onMouseEnter={() => setActive(skill)}
                            onMouseLeave={() => setActive((a) => (a === skill ? null : a))}
                            onFocus={() => setActive(skill)}
                            onBlur={() => setActive((a) => (a === skill ? null : a))}
                            // Select, never toggle: a tap fires a synthetic mouseenter
                            // first, so toggling here would switch it straight back off
                            onClick={() => setActive(skill)}
                            className={`flex items-center gap-1.5 rounded text-sm transition-colors duration-200 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-violet-400 ${
                                active === skill ? "text-white" : "text-neutral-300"
                            } cursor-pointer`}
                        >
                            <span
                                aria-hidden
                                className="h-1 w-1 rounded-full"
                                style={{ background: `rgba(${RGB}, 0.5)` }}
                            />
                            {Icon && (
                                <Icon
                                    className="h-[15px] w-[15px] flex-shrink-0 transition-transform duration-300 hover:scale-125"
                                    style={{ color: meta.color }}
                                />
                            )}
                            <span>{skill}</span>
                        </motion.li>
                    );
                })}
            </motion.ul>

            {/* Trace readout: where the hovered skill was actually used. Fixed
                height in the two-column grid (lg) so neighbours never jump as
                the contents change; on narrower screens the panels stack, so it
                may grow for a long trail instead of clipping it. */}
            <div
                className="flex min-h-[46px] items-center gap-x-3 gap-y-1 overflow-hidden border-t px-4 py-2 font-mono text-[11px] lg:h-[46px] lg:py-0"
                style={{ borderColor: `rgba(${RGB}, 0.14)`, background: `rgba(${RGB}, 0.04)` }}
                aria-live="polite"
            >
                {trail ? (
                    <>
                        <span className="flex-shrink-0 uppercase tracking-[0.2em]" style={{ color: SECTION.light }}>
                            {active} ▸
                        </span>
                        <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                            {trail.map((u) => (
                                <span key={u.label} className="flex items-center gap-1.5 text-neutral-300">
                                    <span
                                        aria-hidden
                                        className="h-1.5 w-1.5 rounded-full"
                                        style={{ background: getSection(u.section).hex, boxShadow: `0 0 5px ${getSection(u.section).hex}` }}
                                    />
                                    {u.label}
                                </span>
                            ))}
                        </span>
                    </>
                ) : (
                    <span className="uppercase tracking-[0.2em] text-neutral-400">
                        hover or tap a skill to trace it
                    </span>
                )}
            </div>

            {/* Scanline sweep on hover, so the panel reads as a live readout */}
            <span
                aria-hidden
                className="pointer-events-none absolute inset-x-0 bottom-0 h-px opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                style={{ background: `linear-gradient(90deg, transparent, ${SECTION.hex}, transparent)` }}
            />
        </motion.section>
    );
}

export function SkillsAndAchievements() {
    return (
        <div
            className="relative w-full overflow-clip py-16"
            id="skills-achievements"
            style={accentVars(SECTION)}
        >
            <Heading section="skills-achievements" />

            <div className="max-w-5xl mx-auto px-8 mt-10">
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    {Object.entries(skillsData).map(([category, skills], i) => (
                        <SystemPanel key={category} category={category} skills={skills} index={i} />
                    ))}
                </div>

                <div className="mt-20">
                    <h3 className="font-display text-2xl md:text-3xl font-bold text-neutral-300 mb-2 text-center">Hackathons &amp; Certification</h3>
                    <div className="mx-auto">
                        <HoverEffectAchievements items={achievementsData} />
                    </div>
                </div>
            </div>
        </div>
    )
}
