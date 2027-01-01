import { ORCID_URL } from "@/lib/orcid";
import { LINKEDIN_URL } from "@/lib/contact";

// Who the site is about, as search engines read it (schema.org), on every page
// (app/layout.tsx); and that the home page is his own (app/page.tsx).

const SITE = "https://miitdaga.in";
const PERSON = `${SITE}/#miit-daga`;
const WEBSITE = `${SITE}/#website`;

export const ABOUT_HIM = {
    "@context": "https://schema.org",
    "@graph": [
        {
            "@type": "Person",
            "@id": PERSON,
            name: "Miit Daga",
            givenName: "Miit",
            familyName: "Daga",
            url: SITE,
            image: `${SITE}/profile.png`,
            jobTitle: "Software Development Engineer",
            description: "Software development engineer and team lead in Kolkata, India, working mostly on backends.",
            address: { "@type": "PostalAddress", addressLocality: "Kolkata", addressRegion: "West Bengal", addressCountry: "IN" },
            alumniOf: { "@type": "CollegeOrUniversity", name: "Vellore Institute of Technology", url: "https://vit.ac.in" },
            hasCredential: { "@type": "EducationalOccupationalCredential", name: "AWS Certified Cloud Practitioner" },
            hasOccupation: { "@type": "Occupation", name: "Software Engineer", skills: "Python, FastAPI, Node.js, TypeScript, PostgreSQL, Redis, AWS, Google Cloud, Next.js, React" },
            knowsLanguage: ["en", "hi", "gu", "bn"],
            knowsAbout: ["Backend development", "Full-stack development", "System design", "FastAPI", "Node.js", "PostgreSQL", "Amazon Web Services", "Google Cloud", "Machine learning", "Deep learning"],
            sameAs: ["https://github.com/miit-daga", LINKEDIN_URL, "https://x.com/miit_daga", "https://instagram.com/miit_daga", ORCID_URL],
        },
        { "@type": "WebSite", "@id": WEBSITE, url: SITE, name: "Miit Daga", inLanguage: "en", about: { "@id": PERSON }, publisher: { "@id": PERSON } },
    ],
};

export const HOME_PAGE = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    "@id": `${SITE}/#home`,
    url: SITE,
    name: "Miit Daga, Software Development Engineer",
    isPartOf: { "@id": WEBSITE },
    mainEntity: { "@id": PERSON },
};

type Article = { slug: string; title: string; found: string; date: string; summary: string; tags: string[] };

/** An article of the engineering log, and where it is on the site. */
export const articlePage = (a: Article) => ({
    "@context": "https://schema.org",
    "@graph": [
        {
            "@type": "BlogPosting",
            "@id": `${SITE}/log/${a.slug}#article`,
            headline: a.found,
            alternativeHeadline: a.title,
            description: a.summary,
            url: `${SITE}/log/${a.slug}`,
            mainEntityOfPage: `${SITE}/log/${a.slug}`,
            image: `${SITE}/log/${a.slug}/opengraph-image`,
            datePublished: a.date,
            keywords: a.tags,
            inLanguage: "en",
            isPartOf: { "@id": WEBSITE },
            author: { "@type": "Person", "@id": PERSON, name: "Miit Daga", url: SITE },
            publisher: { "@id": PERSON },
        },
        {
            "@type": "BreadcrumbList",
            itemListElement: [
                { "@type": "ListItem", position: 1, name: "Miit Daga", item: SITE },
                { "@type": "ListItem", position: 2, name: "Engineering log", item: `${SITE}/log` },
                { "@type": "ListItem", position: 3, name: a.title },
            ],
        },
    ],
});
