"use client";
import { cn } from "@/utils/cn";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CardBackdrop } from "./card-backdrop";
import { useTilt } from "@/lib/use-tilt";
import Link from "next/link";
import { useState, useEffect } from "react";
import { Card, CardTitle, CardDescription } from "./card-hover-effect-publications";
import { AwardPicture, type Award } from "./medal";

type AchievementItem = {
    title: string;
    /** Small line above the title: the placing and the event, or the kind of certificate. */
    eyebrow: string;
    description: string;
    link: string;
    award: Award;
};

export const HoverEffectAchievements = ({
    items,
    className,
}: {
    items: AchievementItem[];
    className?: string;
}) => {
    const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

    return (
        <div className={cn("grid grid-cols-1 py-10 md:grid-cols-2", items.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-2", className)}>
            {items.map((item, idx) => {
                const isLastItem = idx === items.length - 1;
                const isLonelyItem = isLastItem && items.length % 2 === 1;

                return (
                    <TiltCard
                        key={item.title}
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

const TiltCard = ({
    item,
    idx,
    isLonelyItem,
    hoveredIndex,
    setHoveredIndex,
}: {
    item: AchievementItem;
    idx: number;
    isLonelyItem: boolean;
    hoveredIndex: number | null;
    setHoveredIndex: (idx: number | null) => void;
}) => {
    const tilt = useTilt(10, 10);
    const { rotateX, rotateY } = tilt;
    // (no tilt under reduced motion; read after mount so the first render matches the server)
    const reduceMotion = useReducedMotion();
    const [reduceTilt, setReduceTilt] = useState(false);
    useEffect(() => setReduceTilt(!!reduceMotion), [reduceMotion]);

    const handleMouseLeave = () => {
        setHoveredIndex(null);
        tilt.onMouseLeave();
    };

    return (
        <motion.div
            className={cn(
                "relative group block p-2 h-full perspective-1000",
                isLonelyItem ? "md:w-1/2 lg:w-full" : "w-full",
                isLonelyItem && "md:col-span-2 md:justify-self-center lg:col-span-1 lg:justify-self-auto",
            )}
            style={{ perspective: 1000 }}
        >
            <CardBackdrop tilt={reduceTilt ? undefined : { rotateX, rotateY }} />
            <motion.div
                style={reduceTilt ? { transformStyle: "preserve-3d" } : { rotateX, rotateY, transformStyle: "preserve-3d" }}
                className="h-full w-full"
            >
                <Link
                    href={item.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block h-full w-full rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                    onMouseEnter={() => setHoveredIndex(idx)}
                    onMouseMove={tilt.onMouseMove}
                    onMouseLeave={handleMouseLeave}
                >
                    <AnimatePresence>
                        {hoveredIndex === idx && (
                            <motion.span
                                className="absolute inset-0 h-full w-full block rounded-3xl"
                                layoutId="hoverBackgroundAchievements"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.2 }}
                                style={{
                                    transform: "translateZ(-10px)",
                                    background:
                                        "linear-gradient(to bottom right, rgba(var(--accent-rgb, 45, 212, 191), 0.2), rgba(var(--accent-rgb-2, 59, 130, 246), 0.16), rgba(var(--accent-rgb, 45, 212, 191), 0.08))",
                                }}
                            />
                        )}
                    </AnimatePresence>
                    <div style={{ transform: "translateZ(20px)" }} className="h-full">
                        <Card className="w-full h-full" isHovered={hoveredIndex === idx}>
                            <div className="flex flex-col items-center text-center p-4">
                                <AwardPicture award={item.award} isHovered={hoveredIndex === idx} pointerX={tilt.x} pointerY={tilt.y} />
                                <p className="mb-1 mt-4 text-sm font-medium" style={{ color: "rgb(var(--accent-rgb, 134, 187, 141))" }}>
                                    {item.eyebrow}
                                </p>
                                <CardTitle className="mt-0">{item.title}</CardTitle>
                                <CardDescription className="mt-2">{item.description}</CardDescription>
                            </div>
                        </Card>
                    </div>
                </Link>
            </motion.div>
        </motion.div>
    );
};