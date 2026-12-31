// What the idle alien (idle-alien.tsx) says, and how he picks what to say next.

// Muttered while he browses the page, thinking nobody's watching
export const ALIEN_LINES = [
    "Hello? Anyone home?",
    "Hmm. Nice portfolio. For a human.",
    "Don't mind me. Just browsing.",
    "The human seems to be away...",
    "I was told there would be snacks.",
    "Interesting species. Writes TypeScript.",
    "Earth UI has gotten better, honestly.",
    "The dish down there takes messages. Should I send one?",
    "Our pilots could learn from this one.",
    "No bugs spotted. Suspicious.",
    "I could abduct this website. Hypothetically.",
    "Dark mode. A civilized planet after all.",
    "Wait till the mothership sees this.",
    "Smells like caffeine in here.",
    "Definitely stealing this idea for my homeworld.",
];

// About whichever section is on screen
export const SECTION_LINES: Record<string, string[]> = {
    hero: [
        "So this is the famous hologram.",
        "The little astronaut seems nice.",
        "That face is everywhere on this site.",
        "Gold hologram. Fancy.",
        "He's the tall one on the right, right?",
    ],
    "about-me": ["Four human languages. Show-off.", "A quick learner, it says. We'll see."],
    workex: ["Five missions already. Does he sleep?", "Tata Power. Could they spare some for my ship?", "Remote work. Like us. From very remote."],
    education: ["9.22 out of 10. We grade in light-years.", "Twelve years at one school. Commitment."],
    "skills-achievements": [
        "Two second places. Where's first, Earthling?",
        "He knows Git. Respect.",
        "FastAPI. Fast? We have warp.",
        "Medals! We give ours for surviving hyperspace.",
        "Hover a skill. It tells you where he used it. Fancy.",
        "Nine languages. I speak forty, but still.",
    ],
    projects: ["A seeding tool. We seed whole planets.", "These little terminals type by themselves. Spooky.", "flowsquire sorts files. Mine are in a black hole."],
    publications: ["Lifetime equals row count? Even I can count rows.", "Peer reviewed. My peers review by probing.", "Caught 27 of 28. I'd have been the 28th."],
    contact: [
        "Ooh, a visitor pass. Do they let aliens aboard?",
        "That dish heard us coming. Impressive.",
        "Send a message. The dish does the shouting.",
        "The globe knows where I'm from. Rude.",
        "That crew card is shinier than mine.",
        "Every light up there is a visitor. Press one.",
        "Leave a signal. I left three. They filtered two.",
        "Kolkata station, reachable at light speed. Handy.",
    ],
};

// Kolkata's night: he creeps
export const NIGHT_LINES = ["Shh. He's asleep.", "*yawn* Night shift again.", "Tiptoe. Tiptoe.", "Torch on. Snacks: none.", "Even the astronaut's out cold."];

// A visitor he has seen on an earlier visit
export const RETURN_LINES = ["You again?", "Oh. It's you. Hi again.", "Back already? I haven't finished browsing."];

// What he has left to say, per pool, for the whole visit: every line of a pool
// is said once before any comes round again. Kept outside the component (he
// leaves and comes back) and in sessionStorage (reloads), and a fresh shuffle
// never opens on the line just said
const BAGS_KEY = "alien-line-bags";
const bags: Record<string, string[]> = (() => {
    try {
        return JSON.parse(sessionStorage.getItem(BAGS_KEY) || "{}") as Record<string, string[]>;
    } catch {
        return {};
    }
})();
export function drawLine(name: string, pool: string[], avoid: string | null) {
    // only lines still in the pool (a line edited since the bag was saved is dropped)
    let bag = (bags[name] ?? []).filter((l) => pool.includes(l));
    if (!bag.length) {
        bag = [...pool];
        for (let i = bag.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [bag[i], bag[j]] = [bag[j], bag[i]];
        }
        // drawn from the end: keep the last line said away from it
        if (avoid && bag.length > 1 && bag[bag.length - 1] === avoid) [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
    }
    const line = bag.pop() as string;
    bags[name] = bag;
    try {
        sessionStorage.setItem(BAGS_KEY, JSON.stringify(bags));
    } catch {
        /* ignore */
    }
    return line;
}
