"use client";
import { useRef } from "react";
import { gsap, useMotion } from "@/lib/motion";

// What to do with the two windows, acted out small: the second is taken by its title bar
// and dragged onto the first, and their stars become a black hole. (To
// someone who has asked for less motion it's a still picture of the two.)

const BAR = "flex h-3 items-center gap-[3px] border-b border-white/15 bg-white/15 px-1";

function Tiny({ star, className, name }: { star: string; className: string; name: string }) {
    return (
        <div data-tiny={name} className={`absolute overflow-hidden rounded-[5px] border border-white/30 bg-[#0b0d12]/90 ${className}`}>
            <div className={BAR}>
                {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
                    <i key={c} className="h-[5px] w-[5px] rounded-full" style={{ background: c }} />
                ))}
            </div>
            <span data-star className="absolute left-1/2 top-[calc(50%+6px)] h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: `radial-gradient(circle at 40% 35%, #fff, ${star} 55%)`, boxShadow: `0 0 14px 3px ${star}` }} />
        </div>
    );
}

export function HowTo() {
    const box = useRef<HTMLDivElement>(null);
    useMotion(box, () => {
        const hand = '[data-hand], [data-tiny="two"]';
        gsap.timeline({ repeat: -1, repeatDelay: 0.8, delay: 1.2 })
            .set("[data-hole]", { opacity: 0, scale: 0 })
            .set("[data-star]", { opacity: 1 })
            .fromTo('[data-tiny="two"]', { x: 0, y: 0, opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.4, ease: "back.out(1.7)" })
            .fromTo("[data-hand]", { x: 26, y: 34, opacity: 0 }, { x: 0, y: 0, opacity: 1, duration: 0.6, ease: "power2.out" })
            .to("[data-hand]", { scale: 0.82, duration: 0.15 })
            .to(hand, { x: -125, y: -9, duration: 2, ease: "power1.inOut" })
            .to("[data-star]", { opacity: 0, duration: 0.2 })
            .to("[data-hole]", { opacity: 1, scale: 1, duration: 0.7, ease: "elastic.out(1,0.5)" }, "<")
            .to("[data-hand]", { scale: 1, opacity: 0, duration: 0.3 }, "+=0.9")
            .to('[data-tiny="two"], [data-hole]', { opacity: 0, duration: 0.4 });
    });
    return (
        <div ref={box} role="img" aria-label="Drag the second window by the bar at its top until its star is on the first window's star" className="relative mt-4 h-[124px] w-[270px] [text-shadow:none]">
            <Tiny name="one" star="#ffc24b" className="left-0 top-0 h-[108px] w-[150px]" />
            <Tiny name="two" star="#6fa8ff" className="left-[142px] top-[22px] h-[82px] w-[116px]" />
            <span data-hole className="absolute left-[75px] top-[60px] -ml-[15px] -mt-[15px] h-[30px] w-[30px] rounded-full bg-black opacity-0 shadow-[0_0_0_2px_#ffe0b0,0_0_16px_6px_rgba(255,150,70,0.75)]" />
            <svg data-hand viewBox="0 0 16 20" className="absolute left-[196px] top-[25px] h-5 w-4 drop-shadow-[0_1px_2px_#000]" aria-hidden>
                <path d="M1 1v14l3.6-3.2 2.5 6 2.6-1.1-2.5-5.8H12z" fill="#fff" stroke="#000" strokeWidth="1.1" />
            </svg>
        </div>
    );
}
