// What the site's synthesised sounds all begin with.

/** The browser's audio context (the webkit one on older Safari); null without Web Audio. */
export function makeAudio(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    return AC ? new AC() : null;
}

/** The context kept from last time, or a new one, asked to run if it's asleep. */
export function openAudio(kept: AudioContext | null): AudioContext | null {
    const a = kept ?? makeAudio();
    if (a?.state === "suspended") a.resume().catch(() => {});
    return a;
}

/** White noise, this many seconds of it, ready to be started. */
export function noise(a: AudioContext, seconds: number) {
    const buf = a.createBuffer(1, Math.floor(a.sampleRate * seconds), a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = a.createBufferSource();
    src.buffer = buf;
    return src;
}
