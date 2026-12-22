"use client";
import { memo, type ReactNode } from "react";
import { aboutme } from "@/constants/about";
import Paragraph from "@/components/Paragraph";
import { Stats } from "@/components/Stats";
import { ConstellationPuzzle } from "@/components/ui/constellation-puzzle";
import { WorkExp } from "@/components/WorkExp";
import { Education } from "@/components/Education";
import { SkillsAndAchievements } from "@/components/SkillsAndAchievements";
import Projects from "@/components/Projects";
import { ArcadeTeaser } from "@/components/ui/arcade-teaser";
import Publications from "@/components/Publications";
import { Contact } from "@/components/Contact";
import { SectionDivider } from "@/components/ui/section-divider";
import { Reveal } from "@/components/ui/reveal";
import { Fragment as Collectible } from "@/components/ui/collectibles";

// Everything below the hero, in one chunk that app/page.tsx loads after the
// hero's (components/site-hero.tsx), and shows a part at a time when it can, so
// building it never holds up the entry or the hero.

const PARTS: ReactNode[] = [
    <Reveal key="about">
        <div id="about-me" className="flex flex-col items-center justify-center gap-12 md:gap-16 mx-10 md:mx-20 my-10 md:my-20">
            <Paragraph para={aboutme} />
            <Stats />
            <ConstellationPuzzle />
        </div>
    </Reveal>,
    <div key="workex">
        <SectionDivider variant="comet" section="workex" />
        <Reveal>
            <div className="relative">
                <WorkExp />
                <Collectible id="workex" className="top-10 right-6 md:right-16" />
            </div>
        </Reveal>
    </div>,
    <div key="education">
        <SectionDivider variant="planet" section="education" />
        <Reveal>
            <div className="relative">
                <Education />
                <Collectible id="education" className="top-12 left-6 md:left-16" />
            </div>
        </Reveal>
    </div>,
    <div key="skills">
        <SectionDivider variant="constellation" section="skills-achievements" />
        <Reveal>
            <div className="relative">
                <SkillsAndAchievements />
                <Collectible id="skills" className="bottom-12 right-8 md:right-20" />
            </div>
        </Reveal>
    </div>,
    <div key="projects">
        <SectionDivider variant="nova" section="projects" />
        <Reveal>
            <div className="relative">
                <Projects />
                <Collectible id="projects" className="top-12 left-8 md:left-20" />
            </div>
        </Reveal>
        {/* the crew arcade, where people will see it */}
        <Reveal>
            <ArcadeTeaser />
        </Reveal>
    </div>,
    <div key="publications">
        <SectionDivider variant="galaxy" section="publications" />
        <Reveal>
            <div className="relative">
                <Publications />
                <Collectible id="publications" className="bottom-14 right-8 md:right-24" />
            </div>
        </Reveal>
    </div>,
    <div key="contact">
        <SectionDivider variant="rocket" section="contact" />
        <Reveal>
            <Contact />
        </Reveal>
    </div>,
];

export const ALL_PARTS = PARTS.length;

/** The first `parts` of them. */
export const Sections = memo(function Sections({ parts }: { parts: number }) {
    return <>{PARTS.slice(0, parts)}</>;
});
