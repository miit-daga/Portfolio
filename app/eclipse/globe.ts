import { SHADOW_GLSL } from "./shadow-glsl";
import { photo, program } from "./gl";
import type { Sky } from "@/lib/eclipse-shadow";
import { unit, type Arrow, type Eye } from "@/lib/globe-view";

// The Earth from space during an eclipse of the Sun (WebGL). For every spot on it the share
// of the Sun the Moon hides from there is worked out, and that much light is taken away.

const PHOTOS = [["land", "/eclipse/earth.webp"], ["cloud", "/eclipse/clouds.webp"], ["lights", "/eclipse/lights.webp"]] as const;

/** Where the globe is on the picture, in its own pixels. */
export function globeIn(w: number, h: number) {
    const wide = w >= 1024;
    return wide ? { x: w * 0.67, y: h * 0.5, r: Math.min(w * 0.29, h * 0.43) } : { x: w * 0.5, y: h * 0.695, r: Math.min(w * 0.4, h * 0.295) };
}

/** Null where the browser can't draw it. `onCome`: a picture is in, and it has to be drawn again. */
export function makeGlobe(canvas: HTMLCanvasElement, onCome: () => void) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
    const p = gl && program(gl, SHADOW_GLSL, "the globe's shader");
    if (!gl || !p) return null;
    PHOTOS.forEach(([name, src], i) => {
        photo(gl, i, src, { round: true, onCome });
        gl.uniform1i(gl.getUniformLocation(p, name), i);
    });
    const where = Object.fromEntries(["size", "at", "r", "right", "up", "out_", "sun", "moon"].map((n) => [n, gl.getUniformLocation(p, n)]));
    const arrow = (name: string, a: Arrow) => gl.uniform3f(where[name], ...a);
    return {
        paint({ sun, moon }: Sky, eye: Eye) {
            const [cw, ch] = [canvas.clientWidth, canvas.clientHeight];
            const k = Math.min(window.devicePixelRatio || 1, 2);
            const [w, h] = [Math.round(cw * k), Math.round(ch * k)];
            if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
            gl.viewport(0, 0, w, h);
            const { x, y, r } = globeIn(cw, ch);
            gl.uniform2f(where.size, w, h);
            gl.uniform2f(where.at, x * k, h - y * k);
            gl.uniform1f(where.r, r * k);
            arrow("right", eye.right);
            arrow("up", eye.up);
            arrow("out_", eye.out);
            arrow("sun", unit(sun));
            arrow("moon", moon);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        },
        dispose: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
    };
}
