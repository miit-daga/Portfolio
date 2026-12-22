"use client";
import { createContext } from "react";
import type { CuratedRepo } from "@/constants/projects";

/** The projects that came with the page (app/page.tsx), for components/Projects.tsx; null if they didn't. */
export const ProjectsData = createContext<CuratedRepo[] | null>(null);
