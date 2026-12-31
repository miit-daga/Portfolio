"use client";
import { useCallback, useRef, useState } from "react";
import { motion, useInView, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import Image from "next/image";
import { code128 } from "@/lib/code128";
import { RESUME_PAGE_ABSOLUTE } from "@/lib/resume";

// The crew ID, as a card you could hold: engraved like a passport page, a photo with
// a hologram over its corner, a chip, and a barcode that scans (it says the site's
// address). It tilts with the cursor, the light sliding over it; a click or tap turns
// it over to a QR code for the resume.
// The on-site resume page, so a scan lands on the site rather than in Drive
const QR_TARGET = RESUME_PAGE_ABSOLUTE;
const BARCODE = "MIITDAGA.IN";

// Laid out once at 420 by 265 (a real card's shape) and scaled down on phones
const [W, H] = [420, 265];
export const CARD_BOX = "h-[212px] w-[336px] min-[390px]:h-[225px] min-[390px]:w-[357px] sm:h-[265px] sm:w-[420px]";
const CARD_SCALE = "scale-[0.8] min-[390px]:scale-[0.85] sm:scale-100";

/** The fine lines of a security print: one curve, turned a little further each time. */
function Engraving() {
    const rosette = (cx: number, cy: number, r: number, waves: number, deep: number) =>
        Array.from({ length: 14 }, (_, k) => {
            const turn = (k / 14) * ((Math.PI * 2) / waves);
            return `M${Array.from({ length: 121 }, (_, i) => {
                const a = (i / 120) * Math.PI * 2;
                const at = r * (1 + deep * Math.sin(waves * a + turn * waves));
                return `${(cx + Math.cos(a) * at).toFixed(1)} ${(cy + Math.sin(a) * at).toFixed(1)}`;
            }).join("L")}Z`;
        });
    const waves = Array.from({ length: 22 }, (_, k) => `M${Array.from({ length: 43 }, (_, i) => `${i * 10} ${(k * 12.6 + Math.sin(i * 0.42 + k * 0.33) * 7 + Math.sin(i * 0.17) * 9).toFixed(1)}`).join("L")}`);
    return (
        <svg aria-hidden viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" fill="none">
            <g stroke="#5eead4" strokeWidth="0.5" opacity="0.13">
                {waves.map((d) => (
                    <path key={d.slice(0, 24)} d={d} />
                ))}
            </g>
            <g stroke="#fcd34d" strokeWidth="0.45" opacity="0.2">
                {rosette(352, 172, 62, 9, 0.24).map((d) => (
                    <path key={d.slice(0, 24)} d={d} />
                ))}
            </g>
        </svg>
    );
}

/** The contact chip: eight gold pads round a middle one. */
const Chip = () => (
    <svg aria-hidden viewBox="0 0 44 34" className="h-[34px] w-11 drop-shadow-[0_1px_1px_rgba(0,0,0,0.6)]">
        <defs>
            <linearGradient id="crewChip" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#fbe9b0" />
                <stop offset="0.45" stopColor="#d9ab4a" />
                <stop offset="0.6" stopColor="#f3d587" />
                <stop offset="1" stopColor="#a8772a" />
            </linearGradient>
        </defs>
        <rect x="0.5" y="0.5" width="43" height="33" rx="5.5" fill="url(#crewChip)" stroke="#7a5418" strokeWidth="0.8" />
        <path d="M0 11.5h14M0 22.5h14M30 11.5h14M30 22.5h14M14 0v10q0 1.5 1.5 1.5M30 0v10q0 1.5-1.5 1.5M14 34V24q0-1.5 1.5-1.5M30 34V24q0-1.5-1.5-1.5M14 11.5v11M30 11.5v11M15.5 11.5h13M15.5 22.5h13" fill="none" stroke="#6b4812" strokeWidth="0.9" opacity="0.75" />
    </svg>
);

function Barcode() {
    const bars = code128(BARCODE);
    let x = 0;
    return (
        <svg role="img" aria-label="Barcode for miitdaga.in" viewBox={`0 0 ${bars.reduce((a, b) => a + b, 0)} 26`} preserveAspectRatio="none" className="h-[26px] w-[168px]" shapeRendering="crispEdges">
            {bars.map((w, i) => {
                const at = x;
                x += w;
                return i % 2 ? null : <rect key={at} x={at} width={w} height={26} fill="#0b0f14" />;
            })}
        </svg>
    );
}

// The hologram's picture: a ringed planet, a star and an orbit, cut out of shifting colour
const EMBLEM = `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 60 60'><g fill='none' stroke='#fff' stroke-width='1.6'><circle cx='30' cy='30' r='27.5'/><circle cx='30' cy='30' r='24.5' stroke-width='.7' stroke-dasharray='1.6 1.8'/><path d='M13.5 36.5C7 43 12 44.500 25 39.500S49.500 24 47 19.500c-1-2-5-1.500-9.500.2' stroke-width='2.200'/></g><circle cx='30' cy='30' r='10.500' fill='#fff'/><path d='M44 40l1.400 3.600L49 45l-3.600 1.400L44 50l-1.400-3.600L39 45l3.600-1.400z' fill='#fff'/></svg>`,
)}")`;
function Hologram({ x, y }: { x: MotionValue<number>; y: MotionValue<number> }) {
    const turn = useTransform([x, y], ([a, b]: number[]) => 40 + a * 220 + b * 90);
    const background = useMotionTemplate`conic-gradient(from ${turn}deg at 42% 40%, #7ef9e4, #8fb8ff, #d6a5ff, #ffb3d1, #ffe9a3, #a6ffcb, #7ef9e4)`;
    return <motion.span aria-hidden className="absolute -bottom-3 -right-4 h-[58px] w-[58px] opacity-90" style={{ background, maskImage: EMBLEM, WebkitMaskImage: EMBLEM, maskSize: "contain", WebkitMaskSize: "contain" }} />;
}

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <div>
        <dt className="text-[10.5px] text-teal-100/60">{label}</dt>
        <dd className="text-[13px] font-medium leading-tight text-neutral-50">{children}</dd>
    </div>
);

const FACE = "absolute left-0 top-0 h-[265px] w-[420px] overflow-hidden rounded-[18px] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),inset_0_0_0_1px_rgba(255,255,255,0.1)]";

function Front({ x, y, still }: { x: MotionValue<number>; y: MotionValue<number>; still: boolean }) {
    const at = useTransform(x, [0, 1], ["115%", "-15%"]);
    return (
        <div className={`${FACE} bg-[linear-gradient(135deg,#15303a_0%,#0e1c29_42%,#0a121d_100%)]`} style={{ backfaceVisibility: "hidden", transform: "translateZ(2px)" }}>
            <Engraving />
            <div className="absolute inset-x-6 top-5 flex items-start justify-between">
                <div>
                    <p className="font-display text-[15px] font-bold leading-none text-neutral-50">Starship Portfolio</p>
                    <p className="mt-1.5 text-[11px] leading-none text-teal-200/80">Crew identity card</p>
                </div>
                <Chip />
            </div>

            <div className="absolute left-6 top-[72px]">
                <div className="relative h-[120px] w-[96px] rounded-md bg-[linear-gradient(180deg,#2f7f86_0%,#123848_70%,#0d2a38_100%)] shadow-[0_0_0_1px_rgba(255,255,255,0.22),0_6px_14px_-6px_rgba(0,0,0,0.8)]">
                    <div className="absolute inset-0 overflow-hidden rounded-md">
                        <Image src="/crew-portrait.png" alt="" fill className="object-cover object-top" sizes="200px" />
                    </div>
                    <Hologram x={x} y={y} />
                </div>
            </div>

            <div className="absolute left-[146px] right-6 top-[72px]">
                <p className="font-display text-[29px] font-bold leading-none text-white">Miit Daga</p>
                <p className="mt-2 text-[14px] leading-tight text-neutral-200">
                    Software Development Engineer
                    <br />
                    <span className="text-amber-200">Team Lead</span>
                </p>
                <dl className="mt-3.5 grid grid-cols-[auto_1fr] gap-x-7 gap-y-2">
                    <Field label="Callsign">MIIT-1</Field>
                    <Field label="Home station">Kolkata, India</Field>
                </dl>
            </div>

            <div className="absolute inset-x-6 bottom-[18px] flex items-end justify-between">
                {/* (dark on light, as a scanner needs it) */}
                <div className="rounded-[3px] bg-[#eef1ee] px-2.5 pb-0.5 pt-1.5">
                    <Barcode />
                    <p className="text-center font-mono text-[9px] leading-tight tracking-[0.22em] text-neutral-900">{BARCODE}</p>
                </div>
                <dl className="text-right">
                    <Field label="Clearance">Full stack</Field>
                </dl>
            </div>

            {/* the light, sliding over it as it tilts */}
            {!still && (
                <motion.div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 mix-blend-screen"
                    style={{ backgroundImage: "linear-gradient(108deg, transparent 38%, rgba(190,235,255,0.05) 44%, rgba(255,255,255,0.2) 50%, rgba(255,226,180,0.06) 55%, transparent 62%)", backgroundSize: "220% 100%", backgroundPositionX: at }}
                />
            )}
        </div>
    );
}

const Back = () => (
    <div className={`${FACE} bg-[linear-gradient(135deg,#0c1722_0%,#0e1f2b_55%,#132c36_100%)]`} style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg) translateZ(2px)" }}>
        <Engraving />
        <div className="absolute inset-x-0 top-6 h-11 bg-[linear-gradient(180deg,#1a1512,#070605_30%,#0d0a08)]" />
        <div className="absolute left-6 top-[88px] flex items-center gap-5">
            <div className="rounded-md bg-[#eef1ee] p-2">
                <QRCodeSVG value={QR_TARGET} size={104} bgColor="#eef1ee" fgColor="#0b0f14" level="M" />
            </div>
            <div className="w-[210px]">
                <p className="font-display text-[19px] font-bold leading-tight text-white">Scan for my resume</p>
                <p className="mt-2 text-[13px] leading-snug text-neutral-300">If you find this card, please return it to the nearest launchpad.</p>
            </div>
        </div>
        <p className="absolute inset-x-6 bottom-4 whitespace-pre font-mono text-[12px] leading-[1.35] tracking-[0.13em] text-neutral-300">{"CREW<DAGA<<MIIT<<<<<<<<<<<<<<<<<\nMIIT1<KOLKATA<2257N08836E<<<<<01"}</p>
    </div>
);

export const CrewCard = () => {
    const reduce = !!useReducedMotion();
    const ref = useRef<HTMLDivElement>(null);
    const seen = useInView(ref, { once: true, amount: 0.5 });
    const [flipped, setFlipped] = useState(false);

    // Pointer position as 0..1 across the card
    const px = useMotionValue(0.5);
    const py = useMotionValue(0.5);
    const sx = useSpring(px, { stiffness: 150, damping: 20 });
    const sy = useSpring(py, { stiffness: 150, damping: 20 });
    const rotateX = useTransform(sy, [0, 1], ["10deg", "-10deg"]);
    const rotateY = useTransform(sx, [0, 1], ["-13deg", "13deg"]);

    const onMouseMove = useCallback(
        (e: React.MouseEvent<HTMLDivElement>) => {
            if (reduce || !ref.current) return;
            const rect = ref.current.getBoundingClientRect();
            px.set((e.clientX - rect.left) / rect.width);
            py.set((e.clientY - rect.top) / rect.height);
        },
        [reduce, px, py],
    );
    const onMouseLeave = useCallback(() => {
        px.set(0.5);
        py.set(0.5);
    }, [px, py]);
    const flip = () => setFlipped((f) => !f);

    return (
        <div className="flex flex-col items-center gap-3">
            <div ref={ref} style={{ perspective: 1200 }} onMouseMove={onMouseMove} onMouseLeave={onMouseLeave}>
                <motion.div
                    onClick={flip}
                    onKeyDown={(e) => {
                        if (e.key !== "Enter" && e.key !== " ") return;
                        e.preventDefault();
                        flip();
                    }}
                    role="button"
                    tabIndex={0}
                    aria-label={flipped ? "Crew ID card, showing the resume QR code. Activate to turn it back." : "Crew ID card: Miit Daga, Software Development Engineer, Team Lead, Kolkata. Activate to turn it over for the resume QR code."}
                    className={`relative cursor-pointer rounded-[18px] outline-none focus-visible:ring-2 focus-visible:ring-teal-400 focus-visible:ring-offset-4 focus-visible:ring-offset-black ${CARD_BOX}`}
                    style={reduce ? undefined : { rotateX, rotateY, transformStyle: "preserve-3d" }}
                >
                    {/* its shadow, on whatever's behind */}
                    <div aria-hidden className="absolute inset-3 rounded-[18px] shadow-[0_34px_60px_-10px_rgba(0,0,0,0.95)]" style={{ transform: "translateZ(-30px)" }} />
                    {/* (it swings round to face you as it first comes into view) */}
                    <motion.div
                        className="h-full w-full"
                        initial={reduce ? false : { rotateY: -38, opacity: 0 }}
                        animate={reduce || seen ? { rotateY: flipped ? 180 : 0, opacity: 1 } : undefined}
                        transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 120, damping: 17 }}
                        style={{ transformStyle: "preserve-3d" }}
                    >
                        <div className={`origin-top-left ${CARD_SCALE}`} style={{ width: W, height: H, transformStyle: "preserve-3d" }}>
                            {/* the card's own thickness, seen as it turns */}
                            {[-1.2, 0, 1.2].map((z) => (
                                <div key={z} aria-hidden className="absolute left-0 top-0 h-[265px] w-[420px] rounded-[18px] bg-[#3b5560]" style={{ transform: `translateZ(${z}px)` }} />
                            ))}
                            <Front x={sx} y={sy} still={reduce} />
                            <Back />
                        </div>
                    </motion.div>
                </motion.div>
            </div>
            <p data-sky-avoid className="mt-1 text-[13px] text-neutral-400">
                {flipped ? "Tap to turn it back" : "Tap to turn it over"}
            </p>
        </div>
    );
};
