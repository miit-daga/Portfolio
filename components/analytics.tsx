"use client";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { isOwnVisit } from "@/lib/own-visits";

const others = <E,>(event: E) => (isOwnVisit() ? null : event);

/** Vercel's page views and speed measurements, without Miit's own visits. */
export const SiteAnalytics = () => (
    <>
        <Analytics beforeSend={others} />
        <SpeedInsights beforeSend={others} />
    </>
);
