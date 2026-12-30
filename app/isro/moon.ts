import * as THREE from "three";
import { loadTexture } from "@/app/arcade/space";

// The Moon with its mountains: NASA's colour map of it, lit through the slopes of
// its real heights (the CGI Moon Kit, NASA's Scientific Visualization Studio, from
// the Lunar Reconnaissance Orbiter), so craters fill with shadow toward the edge of
// night. Its dust also throws light back the way it came, which is why a full Moon
// looks flat and bright right to its rim, and not like a ball.

const vertex = /* glsl */ `
    varying vec2 vUv;
    varying vec3 vN;
    varying vec3 vEast;
    varying vec3 vNorth;
    varying vec3 vW;
    void main() {
        vUv = uv;
        vec3 n = normalize(position);
        vec3 east = normalize(cross(vec3(0.0, 1.0, 0.0), n) + vec3(0.0, 0.0, 1e-5));
        mat3 turn = mat3(modelMatrix);
        vN = turn * n;
        vEast = turn * east;
        vNorth = turn * cross(n, east);
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
    }`;
const fragment = /* glsl */ `
    uniform sampler2D uMap;
    uniform sampler2D uRelief;
    uniform vec3 uSun;
    uniform float uHeight;
    varying vec2 vUv;
    varying vec3 vN;
    varying vec3 vEast;
    varying vec3 vNorth;
    varying vec3 vW;
    // (kept as square roots, so gentle slopes have more of the picture's steps)
    float slope(float v) {
        float s = v * 2.0 - 1.0;
        return sign(s) * s * s * 0.6;
    }
    void main() {
        vec3 N = normalize(vN);
        vec3 L = normalize(uSun);
        vec3 V = normalize(cameraPosition - vW);
        vec3 r = texture2D(uRelief, vUv).rgb;
        vec3 hill = normalize(N - normalize(vEast) * slope(r.g) * uHeight - normalize(vNorth) * slope(r.b) * uHeight);
        float toSun = max(dot(hill, L), 0.0);
        float toEye = max(dot(N, V), 0.05);
        float lit = mix(toSun, 1.25 * toSun / (toSun + toEye), 0.62) * smoothstep(-0.05, 0.06, dot(N, L));
        vec3 col = texture2D(uMap, vUv).rgb * (lit * 1.75 + 0.004);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }`;

/** The Moon, `radius` across its middle, lit from `sun` (a world direction); `fine` for its larger pictures. */
export function buildMoon(renderer: THREE.WebGLRenderer, radius: number, sun: THREE.Vector3, fine: boolean, changed: () => void) {
    let loaded = false;
    const loader = new THREE.TextureLoader(
        new THREE.LoadingManager(() => {
            loaded = true;
            changed();
        }),
    );
    const maps = [loadTexture(renderer, loader, fine ? "isro/moon-4k.webp" : "planet-moon.webp"), loadTexture(renderer, loader, fine ? "isro/relief-3k.webp" : "isro/relief-2k.webp", false)];
    const mat = new THREE.ShaderMaterial({ uniforms: { uMap: { value: maps[0] }, uRelief: { value: maps[1] }, uSun: { value: sun }, uHeight: { value: 1.5 } }, vertexShader: vertex, fragmentShader: fragment });
    const globe = new THREE.Mesh(new THREE.SphereGeometry(radius, 160, 96), mat);
    // (its near side toward -x, where the Earth is)
    globe.rotation.y = Math.PI;
    return {
        group: new THREE.Group().add(globe),
        ready: () => loaded,
        dispose: () => maps.forEach((m) => m.dispose()),
    };
}
