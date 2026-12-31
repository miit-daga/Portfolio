// The Earth inside the signal globe (signal-globe.tsx): one disc worked out by the
// graphics card straight from NASA's pictures of it (Blue Marble, its clouds, and its
// lights at night), with day and night where they are now and the thin blue of the air
// round its edge. Its own few lines of WebGL, so the contact section needn't fetch
// three.js for it.

const PICTURES = ["/arcade/isro/earth-day-2k.webp", "/globe/night.webp", "/globe/clouds.webp"];

const vertex = `#version 300 es
in vec2 at;
void main() { gl_Position = vec4(at, 0.0, 1.0); }`;

const fragment = `#version 300 es
precision highp float;
uniform sampler2D uDay;
uniform sampler2D uNight;
uniform sampler2D uClouds;
uniform vec2 uMiddle;
uniform float uRadius;
uniform vec2 uTurn; // theta, phi
uniform vec3 uSun;
uniform float uDrift;
uniform float uIn;
out vec4 colour;
const float PI = 3.14159265;

vec3 earthly(vec3 v) { // from the view to the Earth's own frame
    float c = cos(-uTurn.y), s = sin(-uTurn.y);
    v = vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c);
    c = cos(-uTurn.x); s = sin(-uTurn.x);
    return vec3(v.x * c + v.z * s, v.y, -v.x * s + v.z * c);
}
vec3 look(sampler2D map, vec2 uv, vec2 across, vec2 down) { return textureGrad(map, uv, across, down).rgb; }

void main() {
    vec2 p = (gl_FragCoord.xy - uMiddle) / uRadius;
    float r = length(p);
    // (east is to the right, so x runs the other way: see project() in signal-globe.tsx)
    vec3 edge = earthly(vec3(-p.x, p.y, 0.0) / max(r, 1e-4));
    float lit = smoothstep(-0.35, 0.35, dot(edge, uSun));
    // the air past the edge
    float air = r > 1.0 ? exp(-(r - 1.0) * 26.0) * (0.12 + 0.88 * lit) : 0.0;
    vec4 sky = vec4(vec3(0.34, 0.63, 1.0) * air * 0.75, air * 0.6);

    // (just past the edge it carries on as at the edge, so the last pixels have something to blend)
    vec2 q = r > 0.9995 ? p * (0.9995 / r) : p;
    float z = sqrt(1.0 - dot(q, q));
    vec3 n = earthly(vec3(-q.x, q.y, z));
    float lon = atan(n.z, n.x) / (2.0 * PI);
    vec2 uv = vec2(lon + 0.5, asin(clamp(n.y, -1.0, 1.0)) / PI + 0.5);
    // (the map's ends meet at 180 degrees: how fast it goes by is taken without that jump)
    vec2 across = dFdx(uv), down = dFdy(uv);
    across.x -= round(across.x); down.x -= round(down.x);

    float up = dot(n, uSun);
    float day = smoothstep(-0.1, 0.22, up);
    float cloud = pow(look(uClouds, uv + vec2(uDrift, 0.0), across, down).r, 1.4);
    vec3 land = pow(look(uDay, uv, across, down), vec3(2.2));
    vec3 col = land * (max(up, 0.0) * 2.3 + 0.03) * (1.0 - cloud * 0.55);
    vec3 warm = mix(vec3(1.0, 0.76, 0.55), vec3(1.0), smoothstep(0.0, 0.3, up));
    col = mix(col, warm * (max(up, 0.0) * 1.25 + 0.012), cloud * 0.8);
    vec3 lights = pow(look(uNight, uv, across, down), vec3(1.7));
    col += lights * vec3(1.0, 0.74, 0.42) * 2.6 * (1.0 - day) * (1.0 - cloud * 0.6);
    // moonlight, just enough to tell land from sea
    col += land * vec3(0.4, 0.6, 1.0) * 0.14 * (1.0 - day);
    // the Sun on the sea
    vec3 half_ = normalize(uSun + earthly(vec3(0.0, 0.0, 1.0)));
    float sea = 1.0 - smoothstep(0.0, 0.035, land.r + land.g - land.b * 1.1);
    col += sea * pow(max(dot(n, half_), 0.0), 60.0) * 0.5 * day * (1.0 - cloud);
    // the haze of the air, thickest toward the edge
    float rim = pow(1.0 - z, 3.0);
    col = mix(col, vec3(0.2, 0.46, 1.0) * (0.05 + 0.95 * smoothstep(-0.2, 0.35, up)), rim * 0.72 + 0.03 * day);
    col = pow(1.0 - exp(-col * 1.5), vec3(1.0 / 2.2));

    float inside = 1.0 - smoothstep(1.0 - 1.6 / uRadius, 1.0, r);
    colour = mix(sky, vec4(col, 1.0), inside) * uIn;
}`;

export type Pose = { theta: number; phi: number; radius: number; x: number; y: number; sun: readonly [number, number, number] };

/** Null where there's no WebGL 2. `changed` is called when its pictures are in. */
export function buildGlobeEarth(canvas: HTMLCanvasElement, changed: () => void) {
    const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
    const program = gl?.createProgram();
    if (!gl || !program) return null;
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
        const shader = gl.createShader(type)!;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(gl.getAttribLocation(program, "at"));
    gl.vertexAttribPointer(gl.getAttribLocation(program, "at"), 2, gl.FLOAT, false, 0, 0);
    const where = (name: string) => gl.getUniformLocation(program, name);
    const at = { middle: where("uMiddle"), radius: where("uRadius"), turn: where("uTurn"), sun: where("uSun"), drift: where("uDrift"), in: where("uIn") };
    ["uDay", "uNight", "uClouds"].forEach((name, i) => gl.uniform1i(where(name), i));

    let arrived = 0;
    let since = 0; // when the last of them came
    let gone = false;
    PICTURES.forEach((src, i) => {
        const img = new Image();
        img.onload = () => {
            if (gone) return;
            gl.activeTexture(gl.TEXTURE0 + i);
            gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            if (++arrived < PICTURES.length) return;
            since = performance.now();
            changed();
        };
        img.src = src;
    });
    return {
        ready: () => arrived === PICTURES.length && !gl.isContextLost(),
        /** The Earth in this pose, in the canvas's own pixels (y down). It fades in as it first shows. */
        draw({ theta, phi, radius, x, y, sun }: Pose, still: boolean) {
            gl.viewport(0, 0, canvas.width, canvas.height);
            gl.uniform2f(at.middle, x, canvas.height - y);
            gl.uniform1f(at.radius, radius);
            gl.uniform2f(at.turn, theta, phi);
            gl.uniform3f(at.sun, ...(sun as [number, number, number]));
            // (the clouds move on, about once round in three weeks)
            gl.uniform1f(at.drift, (Date.now() / (21 * 86_400_000)) % 1);
            gl.uniform1f(at.in, still ? 1 : Math.min(1, (performance.now() - since) / 700));
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        },
        dispose() {
            gone = true;
            gl.getExtension("WEBGL_lose_context")?.loseContext();
        },
    };
}
