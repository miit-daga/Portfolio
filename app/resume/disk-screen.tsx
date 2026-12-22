import type { ReactNode } from "react";
import type { Phosphor } from "./pdf-screen";
import { dosColours } from "./dos";
import type { DiskId } from "./floppy";

// The screen a floppy's program runs on (disks.tsx): its command line, then
// the program, or "Reading drive A:" while there isn't one yet. It's apart
// from the programs so it can show while they are still being fetched

export function DiskScreen({ disk, phosphor, children }: { disk: DiskId; phosphor: Phosphor; children?: ReactNode }) {
    const c = dosColours(phosphor);
    const name = disk === "blank" ? "SIGN.EXE" : disk === "alien" ? "?????.EXE" : `${disk.toUpperCase()}.EXE`;
    return (
        <div
            className="resume-scroll absolute inset-0 overflow-y-auto px-4 py-3 font-mono text-[11px] leading-relaxed sm:px-6 sm:text-[13px]"
            style={{ color: c.text, background: c.bg, textShadow: c.glow }}
        >
            <p style={{ color: c.dim }}>A:\&gt;{name}</p>
            {children ?? (
                <p>
                    Reading drive A: <span className="animate-pulse motion-reduce:animate-none">...</span>
                </p>
            )}
        </div>
    );
}
