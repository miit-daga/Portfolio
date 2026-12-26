"use client";

import * as React from "react";
import { Command } from "cmdk";
import { motion } from "framer-motion";
import { IconArrowUpRight } from "@tabler/icons-react";

// A row of the command menu, and the small keys drawn beside its hints.

// The selected row, shared with the rows so one highlight can glide between them
export const SelectedRow = React.createContext<{ value: string; reduce: boolean }>({ value: "", reduce: false });
const sameRow = (a?: string, b?: string) => a !== undefined && b !== undefined && a.trim().toLowerCase() === b.trim().toLowerCase();

export function Kbd({ children }: { children: React.ReactNode }) {
    return (
        <kbd className="inline-flex min-w-[16px] items-center justify-center rounded border border-white/10 bg-white/5 px-1 font-mono text-[11px] text-neutral-400">
            {children}
        </kbd>
    );
}

/** One highlight, with its accent bar, gliding from row to row. */
const Highlight = ({ still }: { still: boolean }) => (
    <motion.span
        layoutId="command-menu-highlight"
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 rounded-lg bg-teal-500/10"
        transition={still ? { duration: 0 } : { type: "spring", stiffness: 620, damping: 36 }}
    >
        <span className="absolute left-0 top-1/2 h-5 w-[2px] -translate-y-1/2 rounded-full bg-teal-400" />
    </motion.span>
);

export function Item({
    children,
    icon,
    onSelect,
    external = false,
    value,
    keywords,
    hint,
    tag,
}: {
    children: React.ReactNode;
    icon: React.ReactNode;
    onSelect: () => void;
    external?: boolean;
    value?: string;
    keywords?: string[];
    /** Second line, dimmer. */
    hint?: string;
    /** A small badge, e.g. "you are here". */
    tag?: string;
}) {
    const selected = React.useContext(SelectedRow);
    // One highlight (with its accent bar) glides from row to row instead of each
    // row lighting up on its own; rows without a value fall back to the old look
    const glides = value !== undefined;
    const active = glides && sameRow(selected.value, value);
    return (
        <Command.Item
            value={value}
            keywords={keywords}
            onSelect={onSelect}
            className={`group relative isolate flex cursor-pointer select-none items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-neutral-300 outline-none transition-colors data-[selected=true]:text-white ${glides ? "" : "data-[selected=true]:bg-teal-500/10"}`}
        >
            {active && <Highlight still={selected.reduce} />}
            {!glides && (
                <span className="absolute left-0 top-1/2 h-5 w-[2px] -translate-y-1/2 rounded-full bg-teal-400 opacity-0 transition-opacity group-data-[selected=true]:opacity-100" />
            )}
            <span className="flex w-[18px] justify-center text-neutral-500 transition-colors group-data-[selected=true]:text-teal-300 [&>svg]:h-[18px] [&>svg]:w-[18px]">
                {icon}
            </span>
            <span className="min-w-0 flex-1">
                <span className="block truncate">{children}</span>
                {hint && <span className="block truncate text-[11px] text-neutral-500">{hint}</span>}
            </span>
            {tag && (
                <span className="rounded-full border border-teal-400/30 bg-teal-400/10 px-2 py-0.5 font-mono text-[11px] uppercase tracking-wider text-teal-200">
                    {tag}
                </span>
            )}
            {external ? (
                <IconArrowUpRight className="h-3.5 w-3.5 text-neutral-400 transition-colors group-data-[selected=true]:text-teal-300" />
            ) : (
                <span className="font-mono text-[11px] text-neutral-400 opacity-0 transition-opacity group-data-[selected=true]:opacity-100">↵</span>
            )}
        </Command.Item>
    );
}
