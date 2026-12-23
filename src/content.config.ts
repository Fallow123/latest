import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Every Markdown file in src/content/pages becomes a page at /<file-name>.
// The front matter (between the --- lines) fills the hero and the optional blocks;
// the Markdown below it is the body of the page.
const card = z.object({
  title: z.string(),
  text: z.string().optional(),
  icon: z.string().optional(),
  href: z.string().optional(),
});

const pages = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/pages' }),
  schema: z.object({
    title: z.string(), // browser tab / Google title
    description: z.string(), // Google snippet
    eyebrow: z.string().optional(),
    heading: z.string(),
    intro: z.string().optional(),
    cta: z.object({ label: z.string(), href: z.string() }).optional(),
    // Optional picture shown beside the hero text (path under /public)
    heroImage: z.object({ src: z.string(), alt: z.string(), still: z.string().optional(), screenshot: z.boolean().default(false) }).optional(), // still: shown instead of an animated src to visitors who prefer less motion
    // Show the three-partner card (Ivanti, NetDocuments, TeamDynamix) beside the hero instead of a picture
    partnerPanel: z.boolean().default(false),
    // Optional certification badges that cycle one at a time, in a band right under the hero
    certifications: z.object({ title: z.string(), text: z.string(), badges: z.array(z.object({ src: z.string(), alt: z.string() })) }).optional(),
    // Optional text section shown between the hero and the cards (paragraphs split on blank lines; **bold** and [links](url) allowed)
    overviewTitle: z.string().optional(),
    overviewId: z.string().optional(), // anchor for menu links, e.g. /netdocuments#document-management-system
    overview: z.string().optional(),
    // Optional grid of cards shown under the hero
    cardsTitle: z.string().optional(),
    cards: z.array(card).optional(),
    // Optional groups of linked cards, each with its own heading (used as the chooser on /training)
    cardGroups: z.array(z.object({ title: z.string(), id: z.string().optional(), intro: z.string().optional(), cards: z.array(card) })).optional(),
    // Show the cards on a dark background (for white or light icons)
    cardsDark: z.boolean().default(false),
    // Show the shared patch catalog band (text in src/site.ts) right under the hero
    patchCatalog: z.boolean().default(false),
    // Optional highlight band shown right under the hero (big numbers + a row of tags)
    spotlight: z.object({
      eyebrow: z.string().optional(),
      title: z.string(),
      text: z.string(), // paragraphs split on blank lines
      stats: z.array(z.object({ value: z.string(), label: z.string() })).optional(),
      tagsTitle: z.string().optional(),
      tags: z.array(z.string()).optional(),
      source: z.object({ label: z.string(), href: z.string() }).optional(),
    }).optional(),
    // Optional product tour: rows of screenshot + text, alternating sides
    showcaseTitle: z.string().optional(),
    showcase: z.array(z.object({ title: z.string(), text: z.string(), image: z.string(), alt: z.string() })).optional(),
    // Optional analyst recognition cards, each linking to its source
    recognitionTitle: z.string().optional(),
    recognitionIntro: z.string().optional(),
    recognition: z.array(z.object({ label: z.string(), report: z.string(), source: z.string() })).optional(),
    // Optional logo wall (used on Partners)
    logos: z.array(z.object({ name: z.string(), image: z.string().optional(), href: z.string() })).optional(),
    // Show the shared Consulting / Tech Support / Solutions Architecture cards
    // (text lives in src/site.ts), with an optional page-specific intro above them
    services: z.boolean().default(false),
    servicesIntro: z.string().optional(),
    // Questions and answers shown, collapsed, near the bottom of the page
    faqs: z.array(z.object({ q: z.string(), a: z.string() })).optional(),
    // Show bullet lists as a 2-column checklist (on by default when services is on)
    checklist: z.boolean().optional(),
    // People shown as speaker cards near the bottom (keys from `speakers` in src/site.ts)
    speakersTitle: z.string().optional(),
    speakers: z.array(z.string()).optional(),
    // Show the "Request your discovery call" form at the bottom (default yes)
    contactForm: z.boolean().default(true),
    // Page language ('es' or 'fr' translates the shared labels and the contact form)
    lang: z.enum(['en', 'es', 'fr']).default('en'),
    // Other-language versions of this page, e.g. [{ lang: en, href: /latin-america }] (tells Google they are translations)
    alternates: z.array(z.object({ lang: z.string(), href: z.string() })).optional(),
  }),
});

// Every Markdown file in src/content/webinars becomes a session page at /webinars/<file-name>.
// Leave out `date` until it is set; the session shows as "Date coming soon".
// Leave out `registerUrl` until registration opens; visitors can sign up to be notified instead.
// Once the date has passed, the session moves to "Past sessions" and shows `recordingUrl` if set.
const webinars = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/webinars' }),
  schema: z.object({
    title: z.string(),
    description: z.string(), // Google snippet
    summary: z.string(), // one or two lines shown on cards
    date: z.coerce.date().optional(), // e.g. 2026-11-20T17:00:00Z (the start time, in UTC)
    time: z.string().optional(), // shown as written, e.g. "12:00 PM ET / 9:00 AM PT"
    format: z.string().default('Live online · 60 minutes · Free'),
    speakers: z.array(z.string()),
    takeaways: z.array(z.string()).optional(),
    registerUrl: z.string().optional(),
    recordingUrl: z.string().optional(),
  }),
});

// Every Markdown file in src/content/blog becomes an article at /blog/<file-name>.
// Articles are also edited in the browser with Pages CMS (settings in .pages.yml at the repo root).
// Set `draft: true` to hide an article from the site, the blog list and the RSS feed.
const blog = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string(), // one or two lines for Google, the blog list and social previews
    date: z.coerce.date(),
    author: z.string().default('Latest Solutions'),
    image: z.string().optional(), // cover picture, path under /public (e.g. /images/blog/photo.jpg)
    imageAlt: z.string().optional(),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
  }),
});

const home = defineCollection({
  loader: glob({ pattern: 'home.md', base: './src/content' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    heading: z.string(),
    intro: z.string(),
        solutions: z.array(card), // the four platforms, linked to their pages
    benefits: z.array(card),
    platformsIntro: z.string(), // short line under the platforms heading
    expertise: z.array(z.string()), // Ivanti skills shown as tags
    // "The human side of AI" band: links to the consulting page and the webinars
    humanSide: z.object({ title: z.string(), text: z.string(), cards: z.array(card) }).optional(),

  }),
});

export const collections = { pages, webinars, blog, home };
