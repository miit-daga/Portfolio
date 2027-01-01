// Reads a map tile that comes as shapes (Mapbox's vector tile format, 2.1): its layers,
// and in each the points, lines and areas on it, in the tile's own units.

export type Feature = { type: 1 | 2 | 3; props: Record<string, string | number | boolean>; lines: number[][] };
export type Layer = { extent: number; features: Feature[] };

class Reader {
    private at = 0;
    constructor(private bytes: Uint8Array) {}
    more = () => this.at < this.bytes.length;
    varint() {
        let [value, scale] = [0, 1];
        for (;;) {
            const b = this.bytes[this.at++];
            value += (b & 127) * scale; // (not shifted: some are longer than 32 bits)
            if (b < 128) return value;
            scale *= 128;
        }
    }
    chunk() {
        const n = this.varint();
        this.at += n;
        return this.bytes.subarray(this.at - n, this.at);
    }
    fixed(size: 4 | 8) {
        const v = new DataView(this.bytes.buffer, this.bytes.byteOffset + this.at, size);
        this.at += size;
        return size === 4 ? v.getFloat32(0, true) : v.getFloat64(0, true);
    }
    /** Each field in turn: its number, and what it holds. */
    *fields(): Generator<[field: number, wire: number]> {
        while (this.more()) {
            const tag = this.varint();
            yield [Math.floor(tag / 8), tag % 8];
        }
    }
    skip(wire: number) {
        if (wire === 0) this.varint();
        else if (wire === 2) this.chunk();
        else this.fixed(wire === 1 ? 8 : 4);
    }
}
const text = new TextDecoder();
const zigzag = (n: number) => (n % 2 ? -(n + 1) / 2 : n / 2);
function numbers(bytes: Uint8Array) {
    const r = new Reader(bytes);
    const all: number[] = [];
    while (r.more()) all.push(r.varint());
    return all;
}

function readValue(bytes: Uint8Array): string | number | boolean {
    const r = new Reader(bytes);
    for (const [field, wire] of r.fields()) {
        if (field === 1) return text.decode(r.chunk());
        if (wire === 5) return r.fixed(4);
        if (wire === 1) return r.fixed(8);
        const n = r.varint();
        return field === 7 ? n === 1 : field === 6 ? zigzag(n) : n;
    }
    return "";
}

/** Its pen strokes: each line's x and y in turn. */
function readShape(commands: number[]) {
    const lines: number[][] = [];
    let [x, y, i]: number[] = [0, 0, 0];
    let line: number[] = [];
    while (i < commands.length) {
        const [what, times] = [commands[i] % 8, Math.floor(commands[i] / 8)];
        i++;
        if (what === 7) {
            line.push(line[0], line[1]);
            continue;
        }
        for (let k = 0; k < times; k++, i += 2) {
            x += zigzag(commands[i]);
            y += zigzag(commands[i + 1]);
            if (what === 1) lines.push((line = [x, y]));
            else line.push(x, y);
        }
    }
    return lines;
}

function readLayer(bytes: Uint8Array): [name: string, layer: Layer] {
    const r = new Reader(bytes);
    let [name, extent] = ["", 4096];
    const [keys, values, raw]: [string[], ReturnType<typeof readValue>[], Uint8Array[]] = [[], [], []];
    for (const [field, wire] of r.fields()) {
        if (field === 1) name = text.decode(r.chunk());
        else if (field === 2) raw.push(r.chunk());
        else if (field === 3) keys.push(text.decode(r.chunk()));
        else if (field === 4) values.push(readValue(r.chunk()));
        else if (field === 5) extent = r.varint();
        else r.skip(wire);
    }
    const features = raw.map((bytes): Feature => {
        const f = new Reader(bytes);
        const out: Feature = { type: 1, props: {}, lines: [] };
        for (const [field, wire] of f.fields()) {
            if (field === 2) {
                const tags = numbers(f.chunk());
                for (let i = 0; i + 1 < tags.length; i += 2) out.props[keys[tags[i]]] = values[tags[i + 1]];
            } else if (field === 3) out.type = f.varint() as Feature["type"];
            else if (field === 4) out.lines = readShape(numbers(f.chunk()));
            else f.skip(wire);
        }
        return out;
    });
    return [name, { extent, features }];
}

export function readTile(bytes: Uint8Array): Record<string, Layer> {
    const r = new Reader(bytes);
    const layers: Record<string, Layer> = {};
    for (const [field, wire] of r.fields()) {
        if (field !== 3) {
            r.skip(wire);
            continue;
        }
        const [name, layer] = readLayer(r.chunk());
        layers[name] = layer;
    }
    return layers;
}

// ---- what the two workers that draw tiles share ------------------------------------------

export const isClass = (...all: string[]) => (f: Feature) => all.includes(String(f.props.class));
/** A layer's lines and areas, not its points: those that `has` passes. */
export const shapesOf = (layers: Record<string, Layer>, layer: string, has?: (f: Feature) => boolean) => (layers[layer]?.features ?? []).filter((f) => f.type !== 1 && (has?.(f) ?? true));
export function pathOf(f: Feature, into: Path2D) {
    for (const l of f.lines) for (let i = 0; i < l.length; i += 2) into[i ? "lineTo" : "moveTo"](l[i], l[i + 1]);
}

/** One that answers in time, and well. */
async function answer(url: string, ms: number) {
    const r = await fetch(url, { signal: AbortSignal.timeout(ms) });
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    return r;
}
/** Where a map's tiles are: the address to fill in, from what the map says of itself. */
export const tileAddress = async (source: string) => ((await (await answer(source, 12_000)).json()) as { tiles: string[] }).tiles[0];
export async function fetchTile(address: string, z: number | string, x: number | string, y: number | string) {
    const url = address.replace("{z}", String(z)).replace("{x}", String(x)).replace("{y}", String(y));
    return readTile(new Uint8Array(await (await answer(url, 15_000)).arrayBuffer()));
}
