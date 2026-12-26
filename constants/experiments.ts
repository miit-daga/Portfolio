import { IconMicroscope, IconMoonStars, IconShovel, IconBallpen, IconMap2, IconRoute, IconCake, IconServerOff, IconHourglassHigh, IconMailFast, IconSunHigh, IconVinyl, type Icon } from "@tabler/icons-react";

// The site's experiments, listed once: for their cards above the footer
// (components/ui/more-to-explore.tsx) and the command menu.

export type Page = { href: string; event: string; title: string; line: string; Icon: Icon; rgb: string; newTab?: boolean };
/** `words`: what finds it in the menu; `hint`: what the menu says of it. */
export type Experiment = Page & { words: string; hint: string };

export const EXPERIMENTS: Experiment[] = [
    { href: "/lightspeed", event: "lightspeed_link", title: "The slowest inbox", line: "Messages to the stars, at the speed of light", Icon: IconMailFast, rgb: "251,191,36", words: "slowest inbox message light speed moon mars voyager star send", hint: "messages at the speed of light" },
    { href: "/dot", event: "dot_link", title: "Inside one dot of your screen", line: "Past a hair, a virus and an atom, as far in as anyone has got", Icon: IconMicroscope, rgb: "125,180,255", words: "inside one dot pixel screen zoom atom virus bacteria cell nucleus quark powers of ten microscope small", hint: "from your screen to a quark" },
    { href: "/star", event: "star_link", title: "Kept alive by visitors", line: "One star, fed by every visit. If nobody comes, it dies", Icon: IconSunHigh, rgb: "253,186,116", words: "star kept alive by visitors feed supernova dies", hint: "one star, fed by every visit" },
    { href: "/record", event: "record_link", title: "Your visit, on a record", line: "What you do here becomes a tune, grooves and a sleeve", Icon: IconVinyl, rgb: "253,230,138", words: "record of your visit vinyl tune music sleeve press", hint: "what you did here, as music" },
    { href: "/eclipse", event: "eclipse_link", title: "The next eclipse over you", line: "The Sun's and the Moon's, exactly as they'll look from your town", Icon: IconMoonStars, rgb: "253,186,116", words: "solar lunar eclipse sun moon next total corona blood red glasses town date totality", hint: "minute by minute, from your town" },
    { href: "/future", event: "future_link", title: "The far future", line: "Drag time on to the last star, and see what's left of this site", Icon: IconHourglassHigh, rgb: "251,146,60", words: "far future time slider sun earth end of the world last star fossil", hint: "what will be left of this site" },
    { href: "/break", event: "break_link", title: "Break my server", line: "Switch off a server, or queue for tickets with 25,000 others", Icon: IconServerOff, rgb: "248,113,113", words: "break my server backend load balancer cache database circuit breaker outage simulate tickets queue waiting room booking concert seats", hint: "a working model of a website, to take apart" },
    { href: "/birthday", event: "birthday_link", title: "The sky the night you were born", line: "Your birthday, your town, and every star where it stood", Icon: IconCake, rgb: "253,224,71", words: "birthday sky born star night stars moon date age mars", hint: "and the star whose light set out then" },
    { href: "/journey", event: "journey_link", title: "How this page reached you", line: "The city it came from, and how long the trip took", Icon: IconRoute, rgb: "255,196,107", words: "how this page reached you journey route server network latency cables edge speed", hint: "the real trip it made, measured" },
    { href: "/neighbourhood", event: "neighbourhood_link", title: "The solar system in your neighbourhood", line: "Make the Sun a football, and find Neptune's street", Icon: IconMap2, rgb: "253,230,138", words: "solar system neighbourhood map scale walk town street planets football", hint: "to scale, over your own streets" },
    { href: "/drawing", event: "drawing_link", title: "One picture, drawn by everyone", line: "Add one line a day. Each month's picture is framed", Icon: IconBallpen, rgb: "214,188,140", words: "drawing picture draw everyone shared ink paper gallery frame art", hint: "one line each, once a day" },
    { href: "/dig", event: "dig_link", title: "Dig straight down", line: "Through the middle of the Earth, and out on the other side", Icon: IconShovel, rgb: "251,146,60", words: "dig down through the earth hole centre core mantle fall gravity antipode other side", hint: "from your town, out the other side" },
];
