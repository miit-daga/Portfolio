import Heading from "./Heading"
import { HoverEffectAchievements } from "./ui/card-hover-effect-achievements"
import { SkillsByPlace } from "./ui/skills-by-place"
import { accentVars, getSection } from "@/constants/sections"

const SECTION = getSection("skills-achievements")

const SKILLS = [
    "JavaScript", "TypeScript", "Java", "Python", "C", "C++", "HTML", "CSS", "SQL",
    "NodeJS", "ExpressJS", "FastAPI", "ReactJS", "NextJS", "Bootstrap", "Chakra UI",
    "MongoDB", "MySQL", "PostgreSQL", "Redis", "Firebase", "BigQuery",
    "Git", "Postman", "Playwright", "AWS", "GCP", "Nginx", "VS Code", "Render", "Vercel", "Netlify",
];

const achievementsData = [
    {
        award: "synapse" as const,
        eyebrow: "2nd of 75 teams, Yantra 2025",
        title: "Synapse Hackathon",
        description: "Developed the backend for a tool that automates the MoCA cognitive test, enabling at-home assessment for dementia patients.",
        link: "https://drive.google.com/file/d/1Vlum8GZOXLz00Fti1dgI3qeT8yNSUB4J/view",
    },
    {
        award: "hackovation" as const,
        eyebrow: "2nd of 50 teams, GraVITas 2024",
        title: "Hackovation Hackathon",
        description: "Engineered the backend for a high-volume emergency system that auto-prioritizes calls by severity and dispatches the nearest response teams.",
        link: "https://drive.google.com/file/d/1MxDTGQdqa6crxf11ZEfn_Q_KUPHDnYSX/view",
    },
    {
        award: "cloud" as const,
        eyebrow: "Certification, CLF-C02",
        title: "AWS Certified Cloud Practitioner",
        description: "Amazon's foundation exam on its cloud: the core services, security, architecture and pricing.",
        link: "https://www.credly.com/badges/9d8bff6b-df69-43ef-abb6-152499c0247f/",
    },
];

export function SkillsAndAchievements() {
    return (
        <div className="relative w-full overflow-clip py-16" id="skills-achievements" style={accentVars(SECTION)}>
            <Heading section="skills-achievements" />

            <div className="mx-auto mt-6 max-w-5xl px-4 sm:px-8">
                <SkillsByPlace skills={SKILLS} />

                <div className="mt-16">
                    <h3 data-sky-avoid className="mx-auto mb-2 w-fit text-center font-display text-2xl font-bold text-neutral-100 md:text-3xl">
                        Hackathons and certification
                    </h3>
                    <HoverEffectAchievements items={achievementsData} />
                </div>
            </div>
        </div>
    )
}
