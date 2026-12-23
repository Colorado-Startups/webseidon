// Craft-site rule 5: rendered-HTML ship-blocker checks. Catches unfilled placeholders, leaked local paths,
// missing <title>, missing meta description, and missing alt attributes on content images.
// Zero prose policing, zero dash bans, zero word-count limits.
import { expect, test } from "@playwright/test";

import { PAGES, WORDS } from "./site";

const rules = WORDS.block.map((r) => ({ ...r, re: new RegExp(r.pattern, r.flags ?? "giu") }));

for (const path of PAGES) {
  test(`${path} passes HTML ship-blocker checks`, async ({ page }) => {
    await page.goto(path, { waitUntil: "load" });
    const result = await page.evaluate(() => {
      const attrs = [...document.querySelectorAll("[alt], [aria-label], [title]")].flatMap((e) =>
        ["alt", "aria-label", "title"].map((a) => e.getAttribute(a) ?? ""),
      );
      const description = document.querySelector('meta[name="description"]')?.getAttribute("content")?.trim() ?? "";
      const missingAlt = [...document.querySelectorAll("img")]
        .filter((img) => !img.hasAttribute("alt") && img.getAttribute("aria-hidden") !== "true")
        .map((img) => img.getAttribute("src") ?? "<img>");
      return {
        title: document.title.trim(),
        description,
        missingAlt,
        text: [document.title, description, document.body.innerText, ...attrs].join("\n"),
      };
    });
    const found = rules.flatMap((r) => [...result.text.matchAll(r.re)].map((m) => `${r.id}: "${m[0]}" (${r.why})`));
    if (WORDS.requireTitle && !result.title) found.push("missing-title: page has no <title>");
    if (WORDS.requireDescription && !result.description) found.push("missing-description: page has no meta description");
    if (WORDS.requireImageAlt && result.missingAlt.length > 0) {
      found.push(...result.missingAlt.map((src) => `missing-alt: ${src} has no alt attribute`));
    }
    expect(found, `${path} html checks`).toEqual([]);
  });
}
