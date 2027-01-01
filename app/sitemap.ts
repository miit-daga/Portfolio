import type { MetadataRoute } from 'next'
import { POSTS } from './log/posts'

type Often = 'daily' | 'weekly' | 'monthly' | 'yearly'

const SITE = 'https://miitdaga.in'

// Each page, how often it changes, and how much it matters next to the others
const PAGES: [path: string, often: Often, priority: number][] = [
  ['', 'weekly', 1],
  ['/resume', 'monthly', 0.8],
  ['/brief', 'monthly', 0.8],
  ['/quick-seed', 'monthly', 0.7],
  ['/bugs', 'monthly', 0.7],
  ['/terminal', 'weekly', 0.7],
  ['/isro', 'weekly', 0.6],
  ['/log', 'monthly', 0.6],
  ['/status', 'monthly', 0.4],
  ['/lightspeed', 'daily', 0.6],
  ['/arcade', 'monthly', 0.5],
  ['/dot', 'monthly', 0.5],
  ['/star', 'weekly', 0.5],
  ['/record', 'weekly', 0.5],
  ['/future', 'monthly', 0.5],
  ['/eclipse', 'monthly', 0.6],
  ['/dig', 'monthly', 0.5],
  ['/up', 'monthly', 0.6],
  ['/quakes', 'daily', 0.6],
  ['/password', 'monthly', 0.6],
  ['/drawing', 'daily', 0.5],
  ['/neighbourhood', 'monthly', 0.5],
  ['/journey', 'monthly', 0.5],
  ['/birthday', 'monthly', 0.5],
  ['/break', 'monthly', 0.5],
  ['/time-machine', 'monthly', 0.4],
  ['/privacy', 'yearly', 0.2],
  ['/terms', 'yearly', 0.2],
]

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = PAGES.map(([path, changeFrequency, priority]) => ({ url: `${SITE}${path}`, changeFrequency, priority }))
  // (and each article of the engineering log)
  const articles = POSTS.map((p) => ({ url: `${SITE}/log/${p.slug}`, lastModified: p.date, changeFrequency: 'yearly' as const, priority: 0.7 }))
  return [...pages, ...articles]
}
