import { gsap, isCalm } from "@/lib/motion";
import { altOf, azOf, behind, levelAt, shortWay, steadied, type Held } from "@/lib/telescope";

// Where the view of the sky points (sky.tsx): where the phone does, once it's allowed to
// say how it's held; or wherever it's dragged. None of it leaves the phone.

/** iPhones say which way they're from north beside how they're held, not in it. */
type Said = DeviceOrientationEvent & { webkitCompassHeading?: number; webkitCompassAccuracy?: number };
type Asks = { requestPermission?: () => Promise<"granted" | "denied"> };

const LOWEST = -80;
const HIGHEST = 88;
const NO_WORD_MS = 2200;
const BY_COMPASS_MS = 1000; // how long one that knows north is waited for, before one that doesn't will do

/** What the phone says of how it's held. */
function makeSense() {
    let held: Held | null = null;
    let north = 0; // what its own zero is off by
    let settled = false;
    let [since, compass] = [0, false]; // when it was asked, and whether what it says knows north

    const hear = (e: Event) => {
        const { alpha, beta, gamma, webkitCompassHeading: heading, webkitCompassAccuracy: sure = 0, absolute } = e as Said;
        if (alpha === null || beta === null || gamma === null) return;
        const knows = heading !== undefined || absolute;
        // (without a compass it still says how it turns; the visitor lines it up by hand)
        if (!knows && (compass || performance.now() - since < BY_COMPASS_MS)) return;
        compass ||= knows;
        held = { alpha, beta, gamma };
        if (heading === undefined || sure < 0) return;
        const ahead = behind(held, 0, 0).ahead;
        // (near straight up a heading means little: what it was before is better)
        if (settled && (altOf(ahead) > 25 || altOf(ahead) < -70)) return;
        north += shortWay(north, shortWay(heading, azOf(ahead))) * (settled ? 0.04 : 1);
        settled = true;
    };
    const stop = () => ["deviceorientationabsolute", "deviceorientation"].forEach((n) => window.removeEventListener(n, hear));
    return {
        held: () => held,
        north: () => north,
        knowsNorth: () => compass,
        stop,
        /** Asks; false if it won't, or can't, say. To be called from a press. */
        async start(): Promise<boolean> {
            const asks = window.DeviceOrientationEvent as (typeof DeviceOrientationEvent & Asks) | undefined;
            if (!asks) return false;
            if (asks.requestPermission && (await asks.requestPermission().catch(() => "denied")) !== "granted") return false;
            since = performance.now();
            for (const n of ["deviceorientationabsolute", "deviceorientation"]) window.addEventListener(n, hear);
            await new Promise<void>((done) => {
                const look = () => (held || performance.now() - since > NO_WORD_MS ? done() : void requestAnimationFrame(look));
                look();
            });
            if (!held) stop();
            return held !== null;
        },
    };
}

export type Aim = ReturnType<typeof makeAim>;

export function makeAim() {
    const sense = makeSense();
    const cam = { az: 180, alt: 25 }; // dragged
    let basis = levelAt(cam.az, cam.alt);
    let nudge = 0; // what the visitor has put right by hand
    let dragging = false;
    const byPhone = () => sense.held() !== null;
    return {
        cam,
        view: () => basis,
        byPhone,
        knowsNorth: sense.knowsNorth,
        start: sense.start,
        lively: () => byPhone() || dragging || gsap.isTweening(cam),
        /** Moves the view on by a frame. */
        step() {
            const held = sense.held();
            basis = held ? steadied(basis, behind(held, window.screen.orientation?.angle ?? 0, sense.north() + nudge), 0.22) : levelAt(cam.az, cam.alt);
        },
        drag(across: number, down: number) {
            dragging = true;
            if (byPhone()) return void (nudge += across);
            gsap.killTweensOf(cam);
            cam.az -= across / Math.max(0.25, Math.cos((cam.alt * Math.PI) / 180));
            cam.alt = gsap.utils.clamp(LOWEST, HIGHEST, cam.alt + down);
        },
        /** Let go, still moving at so many degrees a second. */
        drop(across: number, down: number) {
            dragging = false;
            if (byPhone() || isCalm()) return;
            gsap.to(cam, { az: cam.az - across * 0.35, alt: gsap.utils.clamp(LOWEST, HIGHEST, cam.alt + down * 0.35), duration: 1.2, ease: "power3.out", overwrite: true });
        },
        goTo(az: number, alt: number) {
            const far = Math.abs(shortWay(cam.az, az)) + Math.abs(alt - cam.alt);
            gsap.to(cam, { az: cam.az + shortWay(cam.az, az), alt: gsap.utils.clamp(LOWEST, HIGHEST, alt), duration: isCalm() ? 0 : 0.9 + far / 90, ease: "power2.inOut", overwrite: true });
        },
        stop() {
            sense.stop();
            gsap.killTweensOf(cam);
        },
    };
}

/** Dragging and the arrow keys, on what shows the sky. Returns its undo. */
export function takeHold(el: HTMLElement, aim: Aim, degrees: () => number) {
    let last: { id: number; x: number; y: number; t: number; vx: number; vy: number } | null = null;
    const down = (e: PointerEvent) => {
        last = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, vx: 0, vy: 0 };
        el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
        if (last?.id !== e.pointerId) return;
        const k = degrees() / el.clientHeight;
        const [dx, dy, dt] = [(e.clientX - last.x) * k, (e.clientY - last.y) * k, Math.max(1, e.timeStamp - last.t) / 1000];
        aim.drag(dx, dy);
        last = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, vx: dx / dt, vy: dy / dt };
    };
    const up = (e: PointerEvent) => {
        if (last?.id !== e.pointerId) return;
        const still = e.timeStamp - last.t > 80;
        aim.drop(still ? 0 : last.vx, still ? 0 : last.vy);
        last = null;
    };
    const key = (e: KeyboardEvent) => {
        const by = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, 10], ArrowDown: [0, -10] }[e.key];
        if (!by || aim.byPhone()) return;
        e.preventDefault();
        aim.goTo(aim.cam.az + by[0], aim.cam.alt + by[1]);
    };
    const heard = [["pointerdown", down], ["pointermove", move], ["pointerup", up], ["pointercancel", up], ["keydown", key]] as [string, EventListener][];
    heard.forEach(([n, f]) => el.addEventListener(n, f));
    return () => heard.forEach(([n, f]) => el.removeEventListener(n, f));
}

