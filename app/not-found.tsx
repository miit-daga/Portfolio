"use client";
import dynamic from "next/dynamic";

// Every page's first download carries this file, so the 404 page itself (with
// its animation library and its black hole) sits in a chunk of its own, fetched only
// when it's shown. It's still in the HTML as sent.
const NotFoundPage = dynamic(() => import("./not-found-page"));

export default function NotFound() {
    return <NotFoundPage />;
}
