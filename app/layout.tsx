import { VisitTape } from "@/components/visit-tape"
import { StarVisit } from "@/components/star-visit"
import type React from "react"
import type { Metadata } from "next"
import { JetBrains_Mono, Outfit, Space_Grotesk } from "next/font/google"
import { SiteAnalytics } from "@/components/analytics"
import { ErrorReporter } from "@/components/error-reporter"
import { ClickCounter } from "@/components/click-counter"
import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { CommandMenuLoader } from "@/components/ui/command-menu-loader"
import { StardustTrail } from "@/components/ui/stardust-trail"
import { ABOUT_HIM } from "@/lib/structured-data"

const outfit = Outfit({ subsets: ["latin"] })

// Display face for headings only; body copy stays on Outfit
const spaceGrotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-display" })

// One real monospace for every terminal-style label (font-mono), the same on
// every computer; before, it fell back to whatever the system had (Menlo,
// Consolas...), which never matched the two faces above
const jetbrainsMono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" })

const baseUrl = "https://miitdaga.in"

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: {
    default: "Miit Daga · Software Development Engineer, backend and full stack",
    template: "%s | Miit Daga",
  },
  description: "Miit Daga is a software development engineer and team lead in Kolkata, India: backend and full stack with Python, FastAPI, Node.js, PostgreSQL and AWS.",
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    type: "website",
    url: baseUrl,
    siteName: "Miit Daga",
    title: "Miit Daga · Software Development Engineer",
    description: "Miit Daga is a software development engineer and team lead in Kolkata, India: backend and full stack with Python, FastAPI, Node.js, PostgreSQL and AWS.",
    // (the share picture is opengraph-image.jpg, beside this file)
  },
  twitter: {
    card: "summary_large_image",
    site: "@miit_daga",
    creator: "@miit_daga",
    title: "Miit Daga · Software Development Engineer",
    description: "Miit Daga is a software development engineer and team lead in Kolkata, India: backend and full stack with Python, FastAPI, Node.js, PostgreSQL and AWS.",
  },
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Before the first paint: the entry screen is in the page as sent, so it
            shows at once; a visitor who has entered this session (or an ?embed=1
            preview) gets it hidden before it can flash. Phones skip it, for a lighter
            start, and see the hero's words at once instead (ui/hero-first.tsx);
            only after a Big Crunch do they get its Big Bang. And a Mac says Return */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var d=document.documentElement;var p=matchMedia('(max-width:767px),(max-height:500px) and (pointer:coarse)').matches&&!sessionStorage.getItem('after-big-crunch');if(p)d.setAttribute('data-phone','');if(p||sessionStorage.getItem('hasEnteredCosmos')||/[?&]embed=1(&|$)/.test(location.search))d.setAttribute('data-entered','');if(/Mac/.test(navigator.platform))d.setAttribute('data-mac','')}catch(e){}",
          }}
        />
      </head>
      <body className={`${outfit.className} ${spaceGrotesk.variable} ${jetbrainsMono.variable}`}>
        <ErrorReporter />
        <ClickCounter />
        <StarVisit />
        <VisitTape />
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
          {/* Cinematic grade: animated film grain + edge vignette */}
          <div className="bg-noise" />
          <div className="bg-vignette" />
          <StardustTrail />

          {children}
          <CommandMenuLoader />
          <SiteAnalytics />
        </ThemeProvider>
        {/* (in the page as sent, for whatever reads it without running it) */}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ABOUT_HIM) }} />
      </body>
    </html>
  )
}