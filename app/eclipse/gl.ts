// What the pictures drawn with a shader are begun with: one triangle over the whole canvas.

const VERTEX = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;

type Gl = WebGLRenderingContext | WebGL2RenderingContext;

/** Two shaders made into one program; null where the browser can't. `first` names the attribute to be given place 0. */
export function link(gl: Gl, vertex: string, fragment: string, name: string, first?: string) {
    const p = gl.createProgram() as WebGLProgram | null;
    if (!p) return null;
    const shaders: WebGLShader[] = [];
    for (const [kind, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
        const s = gl.createShader(kind);
        if (!s) return null;
        gl.shaderSource(s, text);
        gl.compileShader(s);
        gl.attachShader(p, s);
        shaders.push(s);
    }
    if (first) gl.bindAttribLocation(p, 0, first);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        console.error(`${name}:`, gl.getProgramInfoLog(p), shaders.map((s) => gl.getShaderInfoLog(s)).join(""));
        return null;
    }
    // (they go when their program does)
    for (const s of shaders) gl.deleteShader(s);
    return p;
}

/** The corners of the one triangle, fed to the attribute at `place`. */
export function triangle(gl: Gl, place: number) {
    const corners = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 0, 0);
    return corners;
}

/** A shader over the whole picture; null where the browser can't. */
export function program(gl: WebGL2RenderingContext, fragment: string, name: string) {
    const p = link(gl, VERTEX, fragment, name);
    if (!p) return null;
    gl.useProgram(p);
    triangle(gl, gl.getAttribLocation(p, "p"));
    return p;
}

/** Keeps the canvas as many pixels as it shows, no more than `most` to each of the page's; says how big it is. */
export function fit(gl: WebGL2RenderingContext, canvas: HTMLCanvasElement, most: number) {
    const [cw, ch, k] = [canvas.clientWidth, canvas.clientHeight, Math.min(window.devicePixelRatio || 1, most)];
    const [w, h] = [Math.round(cw * k), Math.round(ch * k)];
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    gl.viewport(0, 0, w, h);
    return { cw, ch, k, w, h };
}

type How = { /** a map of a ball, whose two sides meet */ round?: boolean; onCome?: () => void };
/** A photo on a texture, black till it's in. */
export function photo(gl: WebGL2RenderingContext, unit: number, src: string, { round, onCome }: How = {}) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0]));
    const im = new Image();
    im.onload = () => {
        if (gl.isContextLost()) return;
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
        // (a globe is only ever seen about its own size, or larger)
        if (!round) gl.generateMipmap(gl.TEXTURE_2D);
        for (const [what, how] of [[gl.TEXTURE_MIN_FILTER, round ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, round ? gl.REPEAT : gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, what, how);
        onCome?.();
    };
    im.src = src;
}

/** The Milky Way (NASA's star map), black until it's in. */
export function starMap(gl: WebGL2RenderingContext, ready: () => void) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0]));
    const im = new Image();
    im.onload = () => {
        if (gl.isContextLost()) return;
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        ready();
    };
    im.src = "/arcade/sky.webp";
    return t;
}
