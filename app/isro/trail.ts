import * as THREE from "three";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";

// The way a spacecraft has come: brightest just behind it and fading back along the
// orbit, like a long exposure, over a hair-thin line of the whole (`closed`: round
// and round, so the tail reaches back over where the line begins).

export function buildTrail(points: THREE.Vector3[], { colour = 0xd6ecf5, width = 1.7, closed = false } = {}) {
    const n = points.length - 1;
    const geometry = new LineGeometry().setPositions(points.flatMap((p) => p.toArray()));
    const material = new LineMaterial({ color: colour, linewidth: width, transparent: true, depthWrite: false });
    // (its short pieces overlap at their ends: the brighter of the two shows, not both, or it would look beaded)
    Object.assign(material, { blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    const own = { uHead: { value: 0 }, uLong: { value: 1 }, uAll: { value: 0 }, uTail: { value: 0 }, uRound: { value: closed ? n : 0 } };
    material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, own);
        shader.vertexShader = shader.vertexShader.replace("void main() {", "varying float vAlong;\nvoid main() {\n    vAlong = float(gl_InstanceID) + step(0.5, position.y);");
        shader.fragmentShader = shader.fragmentShader
            .replace("void main() {", "varying float vAlong;\nuniform float uHead;\nuniform float uLong;\nuniform float uAll;\nuniform float uTail;\nuniform float uRound;\nvoid main() {")
            .replace(
                "#include <premultiplied_alpha_fragment>",
                "float back = uHead - vAlong;\n    if (back < 0.0 && uRound > 0.0) back += uRound;\n    float a = gl_FragColor.a * max(uAll, back < 0.0 ? 0.0 : uTail * exp(-back / uLong));\n    gl_FragColor = vec4(gl_FragColor.rgb * a, a);",
            );
    };
    const line = new Line2(geometry, material);
    line.frustumCulled = false;
    return {
        line,
        material,
        /** Flown to `head` (0 to 1 of its points): how strong it is there, how far back it lasts, and how much of the whole line shows. */
        show(head: number, tail: number, long: number, all: number) {
            line.visible = tail > 0.004 || all > 0.004;
            own.uHead.value = head * n;
            own.uTail.value = tail;
            own.uLong.value = long * n;
            own.uAll.value = all;
        },
    };
}
export type Trail = ReturnType<typeof buildTrail>;
