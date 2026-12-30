// ISRO's journeys, for the replay (./journeys.tsx): Chandrayaan-3 to the Moon,
// Mangalyaan to Mars, Aditya-L1 to the Sun–Earth L1 point, step by step, from each
// mission's published figures (ISRO's updates, as compiled on Wikipedia; dates in IST).

export type Scene = "earth" | "moon" | "sun" | "mars" | "l1";
export type Step = {
    date: string;
    title: string;
    text: string;
    scene: Scene;
    /** how many km from the centre the view shows, edge to middle */
    view: number;
    /** an orbit: its lowest and highest altitude above the body (km) */
    orbit?: [number, number];
    /** only the far end is published (its low point is drawn near the one before, and not quoted) */
    farOnly?: boolean;
    kind?: "launch" | "orbit" | "transfer" | "cruise" | "halo" | "land" | "separate";
};
export type Mission = { id: string; name: string; craft: string; rocket: string; summary: string; steps: Step[] };

export const RADIUS: Record<"earth" | "moon" | "mars", number> = { earth: 6371, moon: 1737, mars: 3390 };
export const MOON_DIST = 384400;
export const AU = 149_597_871;
export const L1_DIST = 1_500_000;

export const MISSIONS: Mission[] = [
    {
        id: "chandrayaan-3",
        name: "Chandrayaan-3",
        craft: "Vikram and Pragyan",
        rocket: "LVM3-M4",
        summary: "Apollo reached the Moon in three days. Chandrayaan-3 took 40, spiralling out round the Earth and in round the Moon, because its rocket couldn't throw it there directly: the slow route trades time for fuel. It landed near the Moon's south pole, the first craft ever to.",
        steps: [
            { date: "14 Jul 2023, 2:35 pm", title: "Launch", scene: "earth", view: 45000, orbit: [170, 36500], kind: "launch", text: "LVM3, ISRO's heaviest rocket, lifts off from Sriharikota and leaves Chandrayaan-3 in a long, thin orbit round the Earth." },
            { date: "15 Jul 2023", title: "Orbit raise 1", scene: "earth", view: 50000, orbit: [173, 41762], kind: "orbit", text: "The first of five burns, each fired at the lowest point, where the craft is fastest: a push there stretches the far end most." },
            { date: "17 Jul 2023", title: "Orbit raise 2", scene: "earth", view: 50000, orbit: [226, 41603], kind: "orbit", text: "This one mostly lifted the low point, clear of the thin upper air; the far end barely moved." },
            { date: "18 Jul 2023", title: "Orbit raise 3", scene: "earth", view: 60000, orbit: [228, 51400], kind: "orbit", text: "The far end stretches almost 10,000 km further out." },
            { date: "20 Jul 2023", title: "Orbit raise 4", scene: "earth", view: 82000, orbit: [233, 71351], kind: "orbit", text: "Another 20,000 km on the far end, which now reaches nearly a fifth of the way to the Moon." },
            { date: "25 Jul 2023", title: "Orbit raise 5", scene: "earth", view: 145000, orbit: [236, 127603], kind: "orbit", text: "The last lap round the Earth: the far end now reaches a third of the way to the Moon." },
            { date: "1 Aug 2023, just after midnight", title: "Trans-lunar injection", scene: "earth", view: 420000, orbit: [288, 369328], kind: "transfer", text: "One more burn at the low point, and the orbit's far end reaches out to meet the Moon. Five days coasting across." },
            { date: "5 Aug 2023", title: "Captured by the Moon", scene: "moon", view: 21000, orbit: [164, 18074], kind: "orbit", text: "A braking burn, and the Moon's gravity takes hold: Chandrayaan-3 now circles the Moon instead of the Earth." },
            { date: "6 Aug 2023", title: "Lunar orbit reduced", scene: "moon", view: 7000, orbit: [170, 4313], kind: "orbit", text: "Burns now go the other way, shrinking the orbit: its far end comes in by three quarters." },
            { date: "9 Aug 2023", title: "Lunar orbit reduced", scene: "moon", view: 3900, orbit: [174, 1437], kind: "orbit", text: "The far end comes in by two thirds again." },
            { date: "14 Aug 2023", title: "Lunar orbit reduced", scene: "moon", view: 3300, orbit: [150, 177], kind: "orbit", text: "Nearly a circle now: its high and low points are only 27 km apart." },
            { date: "16 Aug 2023", title: "Final circular orbit", scene: "moon", view: 3300, orbit: [153, 163], kind: "orbit", text: "A last small trim: its high and low points now just 10 km apart, a near-circle about 160 km up, the orbit the lander will leave from." },
            { date: "17 Aug 2023", title: "Separation", scene: "moon", view: 3300, orbit: [153, 163], kind: "separate", text: "Vikram, with the Pragyan rover folded inside, separates from the propulsion module, which stays in orbit." },
            { date: "18 Aug 2023", title: "Deboost 1", scene: "moon", view: 3300, orbit: [113, 157], kind: "orbit", text: "Vikram fires its own engines for the first time, lowering its orbit." },
            { date: "20 Aug 2023, early hours", title: "Deboost 2", scene: "moon", view: 3300, orbit: [25, 134], kind: "orbit", text: "Its low point is now where the powered descent will begin." },
            { date: "23 Aug 2023, 6:03 pm", title: "Landing", scene: "moon", view: 3300, orbit: [25, 134], kind: "land", text: "From 30 km up, a powered descent of about 19 minutes to a soft touchdown near the south pole, at 69.37°S 32.32°E, now named Shiv Shakti point. India became the fourth country to land softly on the Moon, and the first near its south pole." },
        ],
    },
    {
        id: "mangalyaan",
        name: "Mangalyaan",
        craft: "the Mars Orbiter Mission",
        rocket: "PSLV-C25",
        summary: "India's first interplanetary mission reached Mars orbit on its first attempt, the first Asian country to get there, for about ₹450 crore. Its rocket was too small to send it straight to Mars, so it circled the Earth for almost a month first, raising its orbit in six burns.",
        steps: [
            { date: "5 Nov 2013, 2:38 pm", title: "Launch", scene: "earth", view: 30000, orbit: [264, 23904], kind: "launch", text: "PSLV-C25 lifts off from Sriharikota and leaves Mangalyaan in an elongated orbit round the Earth." },
            { date: "7 Nov 2013", title: "Orbit raise 1", scene: "earth", view: 36000, orbit: [260, 28825], farOnly: true, kind: "orbit", text: "The first of the Earth-bound burns, each fired at the low point, where a push stretches the far end most." },
            { date: "8 Nov 2013", title: "Orbit raise 2", scene: "earth", view: 48000, orbit: [260, 40186], farOnly: true, kind: "orbit", text: "The far end stretches over 11,000 km further out." },
            { date: "9 Nov 2013", title: "Orbit raise 3", scene: "earth", view: 82000, orbit: [260, 71636], farOnly: true, kind: "orbit", text: "The biggest stretch yet: over 31,000 km more on the far end." },
            { date: "11 Nov 2013", title: "A burn falls short", scene: "earth", view: 90000, orbit: [260, 78276], farOnly: true, kind: "orbit", text: "This burn delivered far less than planned, adding only about 6,600 km to the far end. ISRO added a supplementary burn to make it up." },
            { date: "13 Nov 2013", title: "Supplementary burn", scene: "earth", view: 135000, orbit: [260, 118642], farOnly: true, kind: "orbit", text: "Back on plan: the far end out by another 40,000 km." },
            { date: "16 Nov 2013", title: "Final orbit raise", scene: "earth", view: 215000, orbit: [260, 192874], farOnly: true, kind: "orbit", text: "The far end now reaches half the way to the Moon, eight times further out than the orbit it launched into." },
            { date: "1 Dec 2013, 12:49 am", title: "Trans-Mars injection", scene: "sun", view: 1.75 * AU, kind: "cruise", text: "The last burn at the low point sends Mangalyaan out of Earth's grip for good, onto an orbit round the Sun whose far end meets Mars. From this burn to Mars took 297 days and 7 hours (often quoted as 298), from 1 December 2013 to 24 September 2014, 323 days after launch: 780 million km of coasting, with small course corrections on the way." },
            { date: "24 Sep 2014, 7:40 am", title: "Mars orbit insertion", scene: "mars", view: 88000, orbit: [421.7, 76993.6], kind: "orbit", text: "A braking burn, and Mars captures it, once round every 72 hours 52 minutes. It went on to work for eight years, planned for six months." },
        ],
    },
    {
        id: "aditya-l1",
        name: "Aditya-L1",
        craft: "India's solar observatory",
        rocket: "PSLV-C57",
        summary: "India's first mission to study the Sun works from the Sun–Earth L1 point, 1.5 million km from Earth toward the Sun, where the pull of the two balances. From there it watches the Sun without ever being eclipsed by the Earth or the Moon.",
        steps: [
            { date: "2 Sep 2023, 11:50 am", title: "Launch", scene: "earth", view: 26000, orbit: [235, 19500], kind: "launch", text: "PSLV-C57 lifts off from Sriharikota and leaves Aditya-L1 in an elongated orbit round the Earth." },
            { date: "3 Sep 2023", title: "Earth-bound burn 1", scene: "earth", view: 29000, orbit: [245, 22459], kind: "orbit", text: "The first of four Earth-bound burns, each fired at the low point, stretching the far end." },
            { date: "5 Sep 2023", title: "Earth-bound burn 2", scene: "earth", view: 48000, orbit: [282, 40225], kind: "orbit", text: "The far end grows by almost 18,000 km." },
            { date: "10 Sep 2023", title: "Earth-bound burn 3", scene: "earth", view: 82000, orbit: [296, 71767], kind: "orbit", text: "The far end grows by over 31,000 km." },
            { date: "15 Sep 2023", title: "Earth-bound burn 4", scene: "earth", view: 140000, orbit: [256, 121973], kind: "orbit", text: "The last loop round the Earth: its far end reaches almost a third of the way to the Moon." },
            { date: "19 Sep 2023, 2 am", title: "Trans-L1 injection", scene: "l1", view: 1_750_000, kind: "cruise", text: "It leaves the Earth for L1, 1.5 million km sunward, about four times as far as the Moon. The crossing takes almost four months." },
            { date: "6 Jan 2024, 4:17 pm", title: "Halo orbit insertion", scene: "l1", view: 1_750_000, kind: "halo", text: "Aditya-L1 settles into a halo orbit around L1, once round every 177.86 days, keeping the Sun in constant view. (Its loop is drawn here schematically.)" },
        ],
    },
];
