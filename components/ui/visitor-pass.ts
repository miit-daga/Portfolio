import { code128 } from "@/lib/code128";
import { rosette, waves } from "@/lib/engraving";
import { EMBLEM } from "./crew-card";

// The visitor's pass (contact-actions.tsx), drawn to a canvas so it can be saved as a
// picture: the crew card's own paper, print and barcode, in amber, with the visitor's
// callsign, their city and an inked stamp of when they came aboard. Their photo, if
// they add one, is drawn here, in the browser, and sent nowhere; without one, the
// hero's astronaut sits for it.

const [W, H] = [1000, 631]; // a real card's shape
const SHARP = 2; // drawn at twice that, for the download
const PHOTO = { x: 57, y: 168, w: 238, h: 298 };
const BARCODE = "MIITDAGA.IN";
type G = CanvasRenderingContext2D;

// The same visitor always gets the same pass number and the same ink
function seeded(text: string) {
    let a = 0;
    for (const ch of text) a = (a * 31 + ch.charCodeAt(0)) >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const picture = (src: string) =>
    new Promise<HTMLImageElement | null>((done) => {
        const img = new Image();
        img.onload = () => done(img);
        img.onerror = () => done(null);
        img.src = src;
    });

function paper(g: G) {
    const body = g.createLinearGradient(0, 0, W, H);
    body.addColorStop(0, "#3a2a14");
    body.addColorStop(0.42, "#1c1713");
    body.addColorStop(1, "#0d0e14");
    g.fillStyle = body;
    g.fillRect(0, 0, W, H);
    g.lineWidth = 1.1;
    g.strokeStyle = "rgba(252,211,77,0.13)";
    for (const d of waves(W, H)) g.stroke(new Path2D(d));
    g.lineWidth = 1;
    g.strokeStyle = "rgba(94,234,212,0.17)";
    for (const d of rosette(838, 410, 150, 9, 0.24)) g.stroke(new Path2D(d));
    // light across it, from the top left
    const sheen = g.createLinearGradient(0, 0, W * 0.75, H);
    sheen.addColorStop(0, "rgba(255,255,255,0.13)");
    sheen.addColorStop(0.35, "rgba(255,255,255,0.03)");
    sheen.addColorStop(0.36, "rgba(255,255,255,0)");
    g.fillStyle = sheen;
    g.fillRect(0, 0, W, H);
}

/** The photo, its foot in shadow, and a hologram over its corner. */
async function portrait(g: G, photo: ImageBitmap | null) {
    const { x, y, w, h } = PHOTO;
    g.save();
    g.shadowColor = "rgba(0,0,0,0.6)";
    g.shadowBlur = 26;
    g.shadowOffsetY = 12;
    const back = g.createLinearGradient(0, y, 0, y + h);
    back.addColorStop(0, "#8a5a22");
    back.addColorStop(1, "#24170d");
    g.fillStyle = back;
    g.beginPath();
    g.roundRect(x, y, w, h, 14);
    g.fill();
    g.restore();
    g.save();
    g.beginPath();
    g.roundRect(x, y, w, h, 14);
    g.clip();
    if (photo) {
        const k = Math.max(w / photo.width, h / photo.height);
        const [cw, ch] = [w / k, h / k];
        g.drawImage(photo, (photo.width - cw) / 2, (photo.height - ch) / 2, cw, ch, x, y, w, h);
    } else {
        const him = await picture("/hero/astronaut-close.webp");
        if (him) g.drawImage(him, x, y, w, h);
    }
    g.restore();
    g.strokeStyle = "rgba(255,255,255,0.3)";
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(x, y, w, h, 14);
    g.stroke();

    // the hologram: shifting colour, cut to the crew's emblem
    const size = 142;
    const emblem = await picture(EMBLEM.slice(5, -2));
    const foil = document.createElement("canvas");
    foil.width = foil.height = size * SHARP;
    const f = foil.getContext("2d");
    if (!emblem || !f || !f.createConicGradient) return;
    const colours = f.createConicGradient(1.1, foil.width * 0.42, foil.width * 0.4);
    ["#7ef9e4", "#8fb8ff", "#d6a5ff", "#ffb3d1", "#ffe9a3", "#a6ffcb", "#7ef9e4"].forEach((c, i) => colours.addColorStop(i / 6, c));
    f.fillStyle = colours;
    f.fillRect(0, 0, foil.width, foil.height);
    f.globalCompositeOperation = "destination-in";
    f.drawImage(emblem, 0, 0, foil.width, foil.height);
    g.globalAlpha = 0.92;
    g.drawImage(foil, x + w - size * 0.72, y + h - size * 0.76, size, size);
    g.globalAlpha = 1;
}

/** The stamp, inked by hand: a little askew, and thin in places. */
function stamp(g: G, boarded: Date, origin: string, font: string, rand: () => number) {
    const s = document.createElement("canvas");
    const [w, h] = [300, 148];
    s.width = w * SHARP;
    s.height = h * SHARP;
    const c = s.getContext("2d");
    if (!c) return;
    c.scale(SHARP, SHARP);
    c.strokeStyle = c.fillStyle = "#ff9d5c";
    c.lineWidth = 4;
    c.beginPath();
    c.roundRect(6, 6, w - 12, h - 12, 14);
    c.stroke();
    c.lineWidth = 1.4;
    c.beginPath();
    c.roundRect(13, 13, w - 26, h - 26, 9);
    c.stroke();
    c.textAlign = "center";
    c.font = `700 36px ${font}`;
    c.fillText("BOARDED", w / 2, 57);
    c.font = `600 21px ${font}`;
    c.fillText(boarded.toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).toUpperCase(), w / 2, 90, w - 40);
    c.font = `600 18px ${font}`;
    c.fillText(origin.toUpperCase(), w / 2, 118, w - 44);
    // where the ink didn't take
    c.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 520; i++) {
        c.globalAlpha = 0.25 + rand() * 0.6;
        c.beginPath();
        c.arc(rand() * w, rand() * h, rand() * rand() * 3.4, 0, Math.PI * 2);
        c.fill();
    }
    g.save();
    g.translate(806, 392);
    g.rotate(-0.13);
    g.globalAlpha = 0.86;
    g.globalCompositeOperation = "screen";
    g.drawImage(s, -w / 2, -h / 2, w, h);
    g.restore();
}

function words(g: G, callsign: string, origin: string, no: string, font: string) {
    type Ink = { size: number; colour?: string; weight?: number; widest?: number };
    const say = (text: string, x: number, y: number, { size, colour = "#fafafa", weight = 600, widest = 900 }: Ink) => {
        g.font = `${weight} ${size}px ${font}`;
        g.fillStyle = colour;
        g.fillText(text, x, y, widest);
    };
    const label = { size: 23, colour: "rgba(254,243,199,0.62)", weight: 500 };
    say("Starship Portfolio", 57, 79, { size: 36, weight: 700 });
    say("Visitor pass", 57, 114, { size: 25, colour: "rgba(253,230,138,0.85)", weight: 500 });
    // the callsign as large as it fits
    let size = 82;
    do g.font = `700 ${(size -= 2)}px ${font}`;
    while (g.measureText(callsign).width > 590 && size > 44);
    say(callsign, 345, 232, { size, colour: "#fff", weight: 700 });
    say("Visitor, all decks", 347, 277, { size: 30, colour: "#fde68a", weight: 500 });
    [["Boarded from", origin], ["Pass", no]].forEach(([name, value], i) => {
        say(name, 347, 338 + i * 84, label);
        say(value, 347, 371 + i * 84, { size: 29, widest: 280 });
    });
    g.textAlign = "right";
    say("Issued by", W - 57, 543, label);
    say("Miit Daga", W - 57, 576, { size: 29 });
    g.textAlign = "left";
}

/** A real one: it scans to the site's address. Dark on light, as a scanner needs it. */
function barcode(g: G) {
    const bars = code128(BARCODE);
    const [x, y, w, h] = [57, 500, 448, 88];
    g.fillStyle = "#eef1ee";
    g.beginPath();
    g.roundRect(x, y, w, h, 7);
    g.fill();
    const each = 400 / bars.reduce((a, b) => a + b, 0);
    let at = x + 24;
    g.fillStyle = "#0b0f14";
    bars.forEach((bar, i) => {
        if (i % 2 === 0) g.fillRect(at, y + 12, bar * each, 50);
        at += bar * each;
    });
    g.font = "500 17px ui-monospace, SFMono-Regular, Menlo, monospace";
    g.textAlign = "center";
    g.fillText(BARCODE.split("").join(" "), x + w / 2, y + 80);
    g.textAlign = "left";
}

/** Resolves to an object URL for the picture, which the caller revokes. */
export async function drawPass(callsign: string, origin: string, boarded: Date, photo?: ImageBitmap | null): Promise<string> {
    const canvas = document.createElement("canvas");
    canvas.width = W * SHARP;
    canvas.height = H * SHARP;
    const g = canvas.getContext("2d");
    if (!g) return "";
    g.scale(SHARP, SHARP);
    // The site's display face, by its generated family name
    await document.fonts.ready;
    const probe = document.querySelector(".font-display");
    const font = probe ? getComputedStyle(probe).fontFamily : "system-ui, sans-serif";
    const rand = seeded(callsign);
    const no = Math.floor(rand() * 0xffffff).toString(16).toUpperCase().padStart(6, "0");

    g.save();
    g.beginPath();
    g.roundRect(0, 0, W, H, 43);
    g.clip();
    paper(g);
    await portrait(g, photo ?? null);
    words(g, callsign, origin, `${no.slice(0, 3)} ${no.slice(3)}`, font);
    stamp(g, boarded, origin, font, rand);
    barcode(g);
    g.restore();
    g.strokeStyle = "rgba(255,255,255,0.24)";
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(1, 1, W - 2, H - 2, 43);
    g.stroke();
    return new Promise((done) => canvas.toBlob((blob) => done(blob ? URL.createObjectURL(blob) : ""), "image/png"));
}
