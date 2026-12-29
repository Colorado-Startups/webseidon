// The site the four page tests read (craft-site rules 2 to 5). Copy this folder to tests/e2e/ and edit the values
// below, or set them through the environment in CI. Each spec imports what it needs from here.

// Every page a visitor can open, as paths. SITE_PAGES="/,/about/" overrides the list.
export const PAGES = (process.env.SITE_PAGES ?? "/").split(",").map((p) => p.trim()).filter(Boolean);

// Start-up JavaScript per page, gzip bytes: a goal, craft-site rule 2. SITE_JS_BUDGET overrides it.
export const START_UP_JS_BYTES = Number(process.env.SITE_JS_BUDGET ?? 15 * 1024);

// Cumulative layout shift per page: web.dev's "good" threshold for CLS (web.dev/articles/cls, read 2026-11-24).
export const MAX_CLS = 0.1;

// Hosts a page may reach besides its own origin, each with its reason. Keep it empty unless a host earns its place.
export const ALLOWED_HOSTS: Record<string, string> = {};

// The pause button's accessible name. Its state lives in aria-pressed, so the name never changes.
export const PAUSE_LABEL = "Pause motion";

// HTML ship-blocker checks (craft-site rule 5): catches unfilled placeholders, leaked local paths,
// and missing title/meta/alt metadata on rendered HTML. No prose policing, dash bans, or word counts.
export const WORDS = {
  block: [
    { id: "placeholder", pattern: "\\b(?:lorem ipsum|todo|tbd|fixme)\\b|\\[TBD\\]", why: "placeholder text left on the page" },
    { id: "local-path", pattern: "(?:/[U]sers/[\\w.-]+|[~]/(?:Developer|Claude|Documents|Library)\\b)", flags: "gu", why: "leaked local machine path" },
    // Case matters here: "nan" is a word, "NaN" is a number that never filled in.
    { id: "unfilled", pattern: "\\{\\{|\\}\\}|\\[object Object\\]|\\bNaN\\b|\\bundefined\\b", flags: "gu", why: "a template value that never filled in" },
  ] as { id: string; pattern: string; flags?: string; why: string }[],
  requireTitle: true,
  requireDescription: true,
  requireImageAlt: true,
};
