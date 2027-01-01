import { useRef, useState } from "react";
import { dosColours } from "./dos";
import { SAMPLE_JOB, SKILL_COUNT, matchJob, type Match } from "./match";
import type { Phosphor } from "./pdf-screen";
import type { Reading } from "./reading";

// The MATCH disk: a job description pasted in, and which of its skills this
// resume names (match.ts does the comparing). Nothing leaves the browser.

type Colours = ReturnType<typeof dosColours>;
type Show = (m: Match) => void;

// (kept while the page is open, so going to look at the resume doesn't lose it)
let lastJob = "";

/** `ready`: the computer has finished with the PDF, so if there's no `resume` by then it couldn't be read. */
export function MatchDisk({ phosphor, resume, ready, onShow }: { phosphor: Phosphor; resume: Reading | null; ready: boolean; onShow: Show }) {
    const c = dosColours(phosphor);
    const compare = (text: string) => (resume && text.trim() ? matchJob(text, resume) : null);
    const [job, setJob] = useState(lastJob);
    const [found, setFound] = useState<Match | null>(() => compare(lastJob));
    const out = useRef<HTMLDivElement>(null);
    const write = (text: string) => {
        lastJob = text;
        setJob(text);
    };
    const run = (text: string) => {
        write(text);
        setFound(compare(text));
        window.setTimeout(() => out.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 60);
    };
    return (
        <div className="max-w-3xl pb-4">
            <p className="mb-2">Hiring? Paste the job description, and see which of its skills this resume names, and where. It stays in your browser.</p>
            <textarea
                value={job}
                onChange={(e) => write(e.target.value)}
                aria-label="Job description"
                placeholder="Paste it here"
                spellCheck={false}
                rows={6}
                // (16px on a phone, or the browser zooms in on it)
                className="resume-scroll block w-full resize-y border bg-transparent p-2 text-base leading-snug outline-none placeholder:text-current placeholder:opacity-40 focus:outline-1 sm:text-[13px]"
                style={{ borderColor: c.dim, color: c.text }}
            />
            <p className="mt-2 flex flex-wrap gap-2">
                <Key c={c} main disabled={!job.trim() || !resume} onClick={() => run(job)}>
                    MATCH
                </Key>
                <Key c={c} disabled={!resume} onClick={() => run(SAMPLE_JOB)}>
                    TRY AN EXAMPLE
                </Key>
                {job && (
                    <Key c={c} onClick={() => run("")}>
                        CLEAR
                    </Key>
                )}
            </p>
            {!resume && <p className="mt-2">{ready ? "The resume couldn't be read here, so there's nothing to match against." : "Opening the resume…"}</p>}
            <div ref={out} aria-live="polite">
                {found && <Findings c={c} found={found} onShow={onShow} />}
            </div>
        </div>
    );
}

function Findings({ c, found, onShow }: { c: Colours; found: Match; onShow: Show }) {
    const { both, missing } = found;
    const total = both.length + missing.length;
    if (!total) return <p className="mt-3">No skills this disk knows are named in that. It knows {SKILL_COUNT}, by name.</p>;
    return (
        <div className="mt-3">
            <p className="font-bold">
                {both.length} of the {total} skills it names {both.length === 1 ? "is" : "are"} on the resume.
            </p>
            {both.length > 0 && (
                <>
                    <div className="mb-3 mt-2">
                        {both.map((b) => (
                            <p key={b.name} className="flex gap-3">
                                <span className="w-36 shrink-0 font-bold sm:w-44">√ {b.name}</span>
                                <span style={{ color: c.dim }}>{b.where.join(", ")}</span>
                            </p>
                        ))}
                    </div>
                    <Key c={c} main onClick={() => onShow(found)}>
                        SHOW THEM ON THE RESUME
                    </Key>
                </>
            )}
            {missing.length > 0 && (
                <p className="mt-3">
                    <span style={{ color: c.dim }}>Asked for, not named on the resume: </span>
                    {missing.join(", ")}.
                </p>
            )}
            <p className="mt-3" style={{ color: c.dim }}>
                It compares words, not experience. For anything it can&apos;t tell you, the CONTACT disk has the way to ask.
            </p>
        </div>
    );
}

function Key({ c, main = false, disabled, onClick, children }: { c: Colours; main?: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
    return (
        <button
            type="button"
            disabled={disabled}
            onClick={onClick}
            className="border px-2 py-0.5 disabled:opacity-50"
            style={main ? { background: c.text, borderColor: c.text, color: c.bg, textShadow: "none" } : { borderColor: c.dim }}
        >
            {children}
        </button>
    );
}
