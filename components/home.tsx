"use client";
import { useState, useEffect, useLayoutEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { m, AnimatePresence, LazyMotion, domAnimation } from "framer-motion";
import {
  IconHome,
  IconCode,
  IconBook,
  IconBriefcase,
  IconAward,
  IconMail,
  IconSchool,
  IconTerminal,
  IconDeviceGamepad2,
  IconSatellite,
} from "@tabler/icons-react";
import { EnterScreen } from "@/components/EnterScreen";
import type { Entry } from "@/components/entry/sky";
import { CollectiblesProvider, CollectibleHUD, FRAGMENTS_STORAGE_KEY } from "@/components/ui/collectibles";
import { BlackHoleOverlay } from "@/components/ui/black-hole";
import { arriveAtSection } from "@/lib/scroll-to-section";
import { setAsleep } from "@/lib/calm";
import { OffscreenPause } from "@/components/ui/offscreen-pause";
import { HeroFirst } from "@/components/ui/hero-first";
import { ProjectsData } from "@/components/projects-data";
import type { CuratedRepo } from "@/constants/projects";

// The page behind the entry screen, in two chunks of its own: the hero with what
// floats over the page (components/site-hero.tsx), then the sections below it
// (components/site-sections.tsx). A first visit sees only the entry screen, so that is
// all it waits for; the chunks are fetched while it is up, and straight away for
// anyone who has entered already (the page then shows as soon as the hero arrives).
const heroPart = () => import("@/components/site-hero");
const sectionsPart = () => import("@/components/site-sections");
if (typeof window !== "undefined") {
  // (data-entered: set before the first paint by the script in app/layout.tsx)
  if (document.documentElement.hasAttribute("data-entered")) void heroPart().then(sectionsPart);
}
const Hero = dynamic(() => heroPart().then((m) => m.Hero));
const HeroChunk = dynamic(() => heroPart().then((m) => m.HeroChunk));
const FloatingNav = dynamic(() => heroPart().then((m) => m.FloatingNav));
const AnimatedBackground = dynamic(() => heroPart().then((m) => m.AnimatedBackground));
const ScrollProgress = dynamic(() => heroPart().then((m) => m.ScrollProgress));
const BackToTop = dynamic(() => heroPart().then((m) => m.BackToTop));
const MobileNotice = dynamic(() => heroPart().then((m) => m.MobileNotice));
const FlightPath = dynamic(() => heroPart().then((m) => m.FlightPath));
const AmbientGlow = dynamic(() => heroPart().then((m) => m.AmbientGlow));
const Sections = dynamic(() => sectionsPart().then((m) => m.Sections));

const whenIdle = (run: () => void) => (window.requestIdleCallback ? window.requestIdleCallback(run, { timeout: 500 }) : window.setTimeout(run, 60));

// Easter eggs load just after first paint, in their own
// chunks, rather than in the page bundle every visitor downloads up front.
// Each renders exactly as before once loaded. The black hole stays eager: it
// is part of the timed Konami sequence and must be ready the instant it fires.
const WarpOverlay = dynamic(() => import("@/components/ui/warp-overlay").then((m) => m.WarpOverlay), { ssr: false });
const DefenseMode = dynamic(() => import("@/components/ui/defense-mode").then((m) => m.DefenseMode), { ssr: false });
const IdleAlien = dynamic(() => import("@/components/ui/idle-alien").then((m) => m.IdleAlien), { ssr: false });
const Presence = dynamic(() => import("@/components/ui/explorers").then((m) => m.Presence), { ssr: false });
const SmoothScroll = dynamic(() => import("@/components/ui/smooth-scroll").then((m) => m.SmoothScroll), { ssr: false });
const LowPower = dynamic(() => import("@/components/ui/low-power").then((m) => m.LowPower), { ssr: false });
const MissionControl = dynamic(() => import("@/components/ui/mission-control").then((m) => m.MissionControl), { ssr: false });

const Home = ({ repos }: { repos: CuratedRepo[] | null }) => {
  // Shown in the page as sent, so it paints at once; hidden before the first
  // paint for anyone who has entered this session (app/layout.tsx), and taken
  // away here as the page starts
  const [showEnterScreen, setShowEnterScreen] = useState(true);
  // Set as the entry starts: the site renders behind the Big Bang and is revealed by it
  const [revealing, setRevealing] = useState(false);
  // The entry to start on: the Big Bang after a Big Crunch, otherwise the
  // porthole; the visitor can switch either way before entering
  const [entry, setEntry] = useState<Entry | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  // Building the page takes a moment, which used to land on the click and freeze the
  // entry. So it's built behind the entry screen, a part at a time while the browser is
  // idle: the sky, then each section, all asleep (lib/calm.ts), with the hero's slow
  // pieces made ready. Only the hero itself is left for the click, so it arrives as it
  // always has
  const [sky, setSky] = useState(false);
  const [parts, setParts] = useState(0);
  const [built, setBuilt] = useState(false); // all there: what measures the page waits for it
  const awake = !showEnterScreen || revealing;
  useLayoutEffect(() => {
    setAsleep(!awake);
    return () => setAsleep(false);
  }, [awake]);
  // The page behind the entry screen can't be scrolled, and shows no scrollbar (nor will
  // it later, where the flight path stands in for one: said now, since the class
  // restyles the whole page)
  useLayoutEffect(() => {
    if (awake || !sky) return;
    const root = document.documentElement;
    root.classList.add("flight-path-active");
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = "";
    };
  }, [awake, sky]);
  const entering = useRef(false); // the entry is playing: nothing else is built meanwhile
  const awakeRef = useRef(awake);
  awakeRef.current = awake;

  // COSMIC EVENT STATE
  const [isImploding, setIsImploding] = useState(false);
  // The page content is far taller than the screen, so the implosion must pivot
  // around the CURRENT viewport centre, not the element's geometric centre.
  const [implodeOrigin, setImplodeOrigin] = useState("50% 50%");
  // Mirror for the konami listener (registered once) to check the live value
  const showEnterScreenRef = useRef(showEnterScreen);
  showEnterScreenRef.current = showEnterScreen;

  useEffect(() => {
    // The terminal's `open` command frames this page with ?embed=1. A preview
    // should land on the site itself; an iframe shares the tab's sessionStorage,
    // so without this it would inherit the portal screen.
    const embedded = new URLSearchParams(window.location.search).get("embed") === "1";
    // entered this session, or a phone, which has no entry screen
    const hasEntered = document.documentElement.hasAttribute("data-entered");
    try {
      if (sessionStorage.getItem("after-big-crunch")) {
        sessionStorage.removeItem("after-big-crunch");
        setEntry("bang");
      }
    } catch {
      /* storage refused: the usual entry */
    }
    if (hasEntered || embedded) setShowEnterScreen(false);
    setIsLoaded(true);

    const konamiCode = ["arrowup", "arrowup", "arrowdown", "arrowdown", "arrowleft", "arrowright", "arrowleft", "arrowright", "b", "a"];
    const keyHistory: string[] = [];

    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't register keys in the black hole or on the enter screen
      if (isImploding || showEnterScreenRef.current) return;

      keyHistory.push(e.key.toLowerCase());
      if (keyHistory.length > konamiCode.length) {
        keyHistory.shift();
      }

      if (JSON.stringify(keyHistory) === JSON.stringify(konamiCode)) {
        triggerCosmicReset();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isImploding]);

  // Build the page: behind the entry screen, or straight away for anyone past it
  useEffect(() => {
    let gone = false;
    const direct = document.documentElement.hasAttribute("data-entered") || new URLSearchParams(window.location.search).get("embed") === "1";
    // One section at a time, when idle (and not while the entry is playing). All at once
    // where the visitor is going straight to a place further down
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const returning = nav !== undefined && nav.type !== "navigate"; // (back to it, or reloaded)
    const allAtOnce = direct && (window.location.hash.length > 1 || window.scrollY > 0 || returning);
    const build = (all: number) => {
      let n = 0;
      const next = () => {
        if (gone) return;
        if (entering.current) return void window.setTimeout(() => whenIdle(next), 200);
        n = allAtOnce ? all : n + 1;
        setParts(n);
        if (n < all) whenIdle(next);
        else setBuilt(true);
      };
      if (allAtOnce) next();
      else whenIdle(next);
    };
    const start = async () => {
      const hero = await heroPart();
      if (gone) return;
      if (!direct && !awakeRef.current) {
        setSky(true);
        whenIdle(hero.warmHero);
      }
      // (its code is read when it comes, which takes a moment as well: not in the middle of the entry)
      while (entering.current && !gone) await new Promise((r) => window.setTimeout(r, 150));
      const { ALL_PARTS } = await sectionsPart();
      if (!gone) build(ALL_PARTS);
    };
    if (direct) void start();
    else whenIdle(start);
    return () => {
      gone = true;
    };
  }, []);

  // Phase one of the implosion: a few visible elements get plucked into the
  // hole one by one (WAAPI, outside React), before the wrapper takes the rest.
  const suckElementsOneByOne = () => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const candidates = Array.from(
      document.querySelectorAll<HTMLElement>("h1, h2, h3, .meteor-border, #about-me p, button, .pulse-border")
    ).filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 20 && r.height > 14 && r.top < vh * 0.95 && r.bottom > vh * 0.05 && r.left < vw && r.right > 0;
    });
    // Keep leaves only, so a card and its own heading don't both fly
    const leaves = candidates.filter((el) => !candidates.some((o) => o !== el && el.contains(o)));
    for (let i = leaves.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [leaves[i], leaves[j]] = [leaves[j], leaves[i]];
    }
    leaves.slice(0, 7).forEach((el, i) => {
      const r = el.getBoundingClientRect();
      const dx = vw / 2 - (r.left + r.width / 2);
      const dy = vh / 2 - (r.top + r.height / 2);
      const spin = i % 2 ? 260 : -260;
      el.animate(
        [
          { transform: "translate(0px, 0px) scale(1) rotate(0deg)", opacity: "1", offset: 0 },
          { transform: `translate(${dx * 0.12}px, ${dy * 0.12}px) scale(0.96) rotate(${spin / 30}deg)`, opacity: "1", offset: 0.35 },
          { transform: `translate(${dx}px, ${dy}px) scale(0.04) rotate(${spin}deg)`, opacity: "0", offset: 1 },
        ],
        { duration: 700, delay: 180 + i * 135, easing: "cubic-bezier(0.55, 0, 1, 0.45)", fill: "forwards" }
      );
    });
  };

  const triggerCosmicReset = () => {
    setImplodeOrigin(`50% ${window.scrollY + window.innerHeight / 2}px`);
    suckElementsOneByOne();
    setIsImploding(true);

    // 1. Wait for animation to finish (Black Hole Suck)
    setTimeout(() => {
      // 2. Clear Session Logic
      try {
        sessionStorage.removeItem("hasEnteredCosmos");
        sessionStorage.removeItem(FRAGMENTS_STORAGE_KEY);
        sessionStorage.removeItem("visitor-callsign");
        // (the reload starts on the Big Bang this once)
        sessionStorage.setItem("after-big-crunch", "1");
      } catch {
        /* storage refused */
      }

      // 3. Scroll to top instantly
      window.scrollTo(0, 0);

      // 4. Force Reload to Trigger Big Bang via EnterScreen
      window.location.reload();
    }, 2500); // 2.5s duration matches the sound effect
  };

  // Honour a #hash once the sections actually exist. The browser tries on load,
  // but the sections only render once the page has started (isLoaded), so
  // there is nothing to scroll to at that moment and it gives up. Affects any deep link to the
  // site, not only the terminal's framed preview.
  useEffect(() => {
    if (!isLoaded || showEnterScreen) return;
    const id = window.location.hash.slice(1);
    if (!id) return;
    // scrollToSection re-reads the target's live position each frame, which
    // matters here because Projects loads asynchronously and shifts the page
    // underneath the scroll.
    let t = 0;
    let tries = 0;
    let leave: (() => void) | undefined;
    const go = () => {
      if (document.getElementById(id)) leave = arriveAtSection(id);
      else if (tries++ < 60) t = window.setTimeout(go, 200); // (its chunk is still on its way)
    };
    t = window.setTimeout(go, 350);
    return () => {
      window.clearTimeout(t);
      leave?.();
    };
  }, [isLoaded, showEnterScreen]);

  const handleEnterComplete = () => {
    entering.current = false;
    setShowEnterScreen(false);
    try {
      sessionStorage.setItem("hasEnteredCosmos", "true");
    } catch {
      /* storage refused: the entry shows again next time */
    }
    document.documentElement.setAttribute("data-entered", "");
  };

  const navItems = [
    {
      name: "About Me",
      link: "#about-me",
      icon: <IconHome className="h-4 w-4 text-neutral-500 dark:text-white" />,
    },
    {
      name: "Work Experience",
      link: "#workex",
      icon: <IconBriefcase className="h-4 w-4 text-neutral-500 dark:text-white" />,
    },
    {
      name: "Education",
      link: "#education",
      icon: <IconSchool className="h-4 w-4 text-neutral-500 dark:text-white" />,
    },
    {
      name: "Skills & Achievements",
      link: "#skills-achievements",
      icon: <IconAward className="h-4 w-4 text-neutral-500 dark:text-white" />,
    },
    {
      name: "Projects",
      link: "#projects",
      icon: <IconCode className="h-4 w-4 text-neutral-500 dark:text-white" />,
    },
    {
      name: "Publications & Patents",
      link: "#publications",
      icon: <IconBook className="h-4 w-4 text-neutral-500 dark:text-white" />,
    },
    {
      name: "Contact",
      link: "#contact",
      icon: <IconMail className="h-4 w-4 text-neutral-500 dark:text-white" />,
    },
    {
      name: "Terminal",
      link: "/terminal.html",
      icon: <IconTerminal className="h-4 w-4 text-neutral-500 dark:text-white" />,
      isDesktopOnly: true,
    },
    {
      name: "Arcade",
      link: "/arcade",
      icon: <IconDeviceGamepad2 className="h-4 w-4 text-neutral-500 dark:text-white" />,
    },
    {
      name: "ISRO",
      link: "/isro",
      icon: <IconSatellite className="h-4 w-4 text-neutral-500 dark:text-white" />,
    },
  ];

  return (
    // Framer's slim core for the first screen: the entry screen, the fragments and
    // the black hole animate with m components and only the features they use
    // (domAnimation). The rest of the page, in its own chunks, brings the rest with them
    <LazyMotion features={domAnimation}>
    <ProjectsData.Provider value={repos}>
    <CollectiblesProvider>
      {/* Phones: the hero's words from the page as sent, until the hero is there */}
      <HeroFirst />
      <HeroChunk />
      {/* Progress Bar - Hide during implosion */}
      {!showEnterScreen && !isImploding && built && <ScrollProgress />}
      {/* Pauses the CSS decorations that are out of view */}
      {(awake || sky) && <OffscreenPause />}
      {/* Keyboard users can jump past the nav and the hero's toys; shown only on focus */}
      {!showEnterScreen && (
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[6000] focus:rounded-full focus:bg-black focus:px-4 focus:py-2 focus:text-sm focus:text-white focus:outline-none focus:ring-2 focus:ring-teal-300"
        >
          Skip to content
        </a>
      )}

      <AnimatePresence>
        {showEnterScreen && (
          <EnterScreen onAnimationComplete={handleEnterComplete} onReveal={() => {
            entering.current = true;
            setRevealing(true);
          }} variant={entry ?? undefined} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {(awake || sky) && (
          // Pass isImploding to background to control stars
          <AnimatedBackground isImploding={isImploding}>

            {/* (in a box of its own, there from the start: added straight beside the page,
                each of these had the whole of it restyled on the click) */}
            <div className="contents">
            {awake && (<>
            {/* 
              FIX: BackToTop moved OUTSIDE the transformed m.div so 'position: fixed' works correctly.
              We add a transition wrapper so it still disappears during the black hole event.
            */}
            <div className={`relative z-50 transition-opacity duration-500 ${isImploding ? "opacity-0" : "opacity-100"}`}>
              <BackToTop />
              <CollectibleHUD isImploding={isImploding} onCosmicReset={triggerCosmicReset} />
              <MobileNotice />
              {built && <FlightPath />}
            </div>

            {/* The singularity itself - fixed at viewport centre, outside the imploding transform */}
            {isImploding && <BlackHoleOverlay />}

            {/* Section-keyed ambient tint behind the page content */}
            {!isImploding && <AmbientGlow />}

            {/* Hyperspace streaks on section warps (renders null while idle) */}
            <WarpOverlay />

            {/* Asteroid shooter over the live page (renders null until triggered) */}
            <DefenseMode />

            {/* Peek-a-boo alien after 30s of inactivity */}
            {!isImploding && <IdleAlien />}

            {/* Who else is aboard right now (the flight path's other ships, the footer's line) */}
            <Presence />

            {/* Ask Mission Control about Miit (the button above the rocket, or the command menu) */}
            {!isImploding && <MissionControl />}

            {/* Black and white for a while: at night, in a solar flare, offline */}
            {!isImploding && <LowPower />}

            {/* The wheel glides */}
            {!isImploding && <SmoothScroll />}
            </>)}
            </div>

            {/* This Motion Div handles the Spaghettification of the UI */}
            <m.div
              initial={{ opacity: 0 }}
              animate={isImploding ? {
                // Resist, shudder, then spaghettify into the hole: the centre is
                // swallowed first while the edges stretch, lag, and finally follow.
                scaleX: [1, 0.94, 0.975, 0.88, 0.94, 0.5, 0],
                scaleY: [1, 0.955, 0.985, 0.9, 1.03, 1.28, 0],
                rotate: [0, -5, 2.5, -9, 3.5, 140, 660],
                rotateX: [0, 1.5, -1.5, 2.5, -2, 10, 24],
                z: [0, 0, 0, 0, -40, -280, -1200],
                x: [0, 7, -8, 9, -6, 0, 0],
                opacity: [1, 1, 1, 1, 1, 0.9, 0],
                filter: ["blur(0px)", "blur(0px)", "blur(0px)", "blur(1px)", "blur(1px)", "blur(5px)", "blur(8px)"],
              } : {
                opacity: awake ? 1 : 0,
                scaleX: 1,
                scaleY: 1,
                rotate: 0,
                rotateX: 0,
                z: 0,
                x: 0,
                // No filter at rest, not even blur(0px): it would put the whole page
                // through a filter on every frame
              }}
              transition={isImploding ? {
                duration: 2.25,
                times: [0, 0.16, 0.28, 0.42, 0.54, 0.8, 1],
                ease: ["easeOut", "easeInOut", "easeOut", "easeInOut", "easeIn", "easeIn"],
              } : {
                duration: 1.0
              }}
              data-site
              // (nothing in it can be reached yet: focus goes back to the way in. Not `inert`,
              // which restyles the whole page as it comes off, on the click)
              aria-hidden={awake ? undefined : true}
              onFocusCapture={awake ? undefined : () => document.querySelector<HTMLElement>('[aria-label="Enter the portfolio"]')?.focus()}
              className="isolate overflow-hidden relative w-full"
              style={{ transformOrigin: implodeOrigin }}
            >
              {/* FIXED: Passing isImploding prop */}
              {awake && <FloatingNav navItems={navItems} isImploding={isImploding} />}

              <main id="content">
              <div>{awake ? <Hero /> : <div className="h-dvh" />}</div>
              {parts > 0 && <Sections parts={parts} />}
              </main>

            </m.div>
          </AnimatedBackground>
        )}
      </AnimatePresence>
    </CollectiblesProvider>
    </ProjectsData.Provider>
    </LazyMotion>
  );
};

export default Home;