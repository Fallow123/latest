# Latest Solutions website

The source for www.latestsolutions.io, built with [Astro](https://astro.build). Every page is a plain Markdown file, so updating the site means editing text, not code.

## Where things live

| To change… | Edit |
| --- | --- |
| Home page text | `src/content/home.md` |
| Any other page (Ivanti, TeamDynamix, About, Partners…) | `src/content/pages/<page-name>.md` |
| Menu, footer, email, address, social links, home page stats, the shared Ivanti services cards | `src/site.ts` |
| Colours and fonts | the top of `src/styles/global.css` |
| Images | `public/images/` |

### Adding a page

Copy an existing file in `src/content/pages/`, rename it (the file name becomes the URL, e.g. `delinea.md` → `/delinea`), and edit the text. Add it to the menu in `src/site.ts` if it should appear there.

### Page front matter

The block between the `---` lines at the top of each page controls the hero and optional sections:

```yaml
title: Shown in the browser tab and on Google
description: The Google snippet
eyebrow: Small label above the heading
heading: The big headline
intro: The paragraph under the headline
cardsTitle: Heading for an optional grid of cards
cards:
  - { title: Card title, text: Card text, href: /optional-link }
services: true      # show the shared Consulting / Tech Support / Architecture cards
servicesIntro: Text shown above those cards
faqs:               # questions shown, collapsed, near the bottom
  - q: The question?
    a: The answer.
contactForm: true   # show the "Request your discovery call" form (default)
```

Everything below the second `---` is the page body in normal Markdown.

## Article writer (/write)

Team members sign in at `/write`, describe an article to Claude in a chat, revise it together, and press **Publish**. Publishing (and deleting, under **My articles**) commits straight to `src/content/blog` on `main`, and Netlify puts the change live in about two minutes. Claude follows the house rules in `netlify/writer/prompt.mts` (partner names and order, no invented facts, links only to real pages) and can search the web to check recent facts.

It needs these environment variables in Netlify (Site configuration > Environment variables). Set them for the **Production** context only, so deploy previews can't publish:

| Variable | Value |
| --- | --- |
| `BLOG_EDITORS` | One editor per line: `email:password:Display Name`, e.g. `jcarver@latestsolutions.io:a-long-unique-password:Jared Carver`. Passwords need at least 8 characters; use 16 or more. Changing this signs everyone out. |
| `BLOG_GITHUB_TOKEN` | A fine-grained GitHub token with access to only the `Fallow123/latest` repository and the **Contents: Read and write** permission. |
| `ANTHROPIC_API_KEY` | Already set for the site chatbot. |
| `WRITER_MODEL` | Optional. Defaults to `claude-opus-5-6`. |

In **Edit by hand**, editors can add a cover picture, pictures in the text and PDFs (up to 4 MB; big photos are scaled down first). Uploads are saved to `public/images/blog/uploads` and `public/files/blog` with `[skip ci]`, so they go live with the next published article.

The server code is in `netlify/functions/writer-*.mts` and `netlify/writer/`. Claude's replies run as a background function and the page polls for progress (kept for a few minutes in Netlify Blobs), so long articles aren't cut off.

### Social posts (Approve button)

After an article is published, **Social posts** (next to the publish message, and in *My articles*) opens a panel with the article's branded images. **Write the posts** has Claude draft a LinkedIn, Facebook and Instagram post from the article, checking its facts against the article's sources. The editor can change or clear any of them, then **Approve and post** sends them through Metricool to go out about three minutes later. Each article can be posted once.

The panel only appears once these are set in Netlify (Production only):

| Variable | What it is |
| --- | --- |
| `METRICOOL_TOKEN` | API token from Metricool > Account Settings > API (needs the Advanced plan) |
| `METRICOOL_USER_ID` | The user ID shown on that same page |

The branded images (`public/images/blog/share/<slug>.png` and `-instagram.png`) are made by the **Blog share images** GitHub Action whenever an article changes on main, and go live with the deploy that follows, a few minutes after the article.

## Running it locally

```sh
npm install
npm run dev      # live preview at http://localhost:4321
npm run build    # production build into dist/
```
