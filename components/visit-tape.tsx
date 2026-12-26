"use client";
import { useEffect } from "react";
import { recordVisit } from "@/lib/visit-tape";

/** Every page: what a visit's record is pressed from (lib/visit-tape.ts). It stays in the browser. */
export function VisitTape() {
    useEffect(() => (/[?&](embed|screen)=1/.test(window.location.search) ? undefined : recordVisit()), []);
    return null;
}
