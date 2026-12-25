---
name: human-copy
description: "Write clear, human founder-to-founder website copy in Webseidon. Non-blocking guidance: plain English, benefits first, and zero internal jargon or policy banners on product pages."
---

# Human-sounding website copy

Write like a sharp, helpful founder talking to other founders. Lead with the benefit, use plain English, and keep internal policy notes in engineering docs and `/privacy/`.

This guide is reference guidance, not a blocking lint gate.

## Principles

1. **Benefits first.** Open with what the page or product does for the reader right now.
2. **Plain English.** Cut internal architecture jargon, compliance slogans, and robotic disclaimers from hero copy.
3. **Simple privacy.** Say what matters plainly (for example, "No one but you sees your data.") and link to `/privacy/`.
4. **Honest AI disclosure.** When a Hero Agent appears on a page, clearly say it is a Hero Agent powered by AI.
5. **Visual first.** Pair concise copy with real diagrams, tables, previews, or screenshots.

## Automated checks (real ship-blockers only)

`templates/tests/words.spec.ts` checks rendered HTML for real ship-blockers only:
- Unfilled placeholders (`[TBD]`, `TODO`, `FIXME`, `Lorem ipsum`, `{{ }}`, `[object Object]`, `NaN`, `undefined`).
- Leaked local machine paths (`/Users/...`, `~/Developer/...`).
- Missing `<title>`, missing meta description, or missing `alt` attributes on content images.
