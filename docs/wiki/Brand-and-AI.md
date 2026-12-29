# Brand & AI Provenance

All official Webseidon assets originate from the 2026-12-10 owner IP transfer recorded in [NOTICE](https://github.com/Colorado-Startups/webseidon/blob/main/NOTICE) and conform to [`Colorado-Startups/brand@v5.10.0`](https://github.com/Colorado-Startups/brand/releases/tag/v5.10.0) (Decision 147, Hero Agents):

> Webseidon is an open-source Hero Agent from Colorado Startups. It runs in your own AI tool and can make mistakes, so inspect its previews and review Cloudflare or DNS changes before shipping.

| Check | Requirement | Tool / Record |
|---|---|---|
| Light-only palette | `#FFFFFF` / `#EBF5FE` surface, `#001970` darkest color | `templates/design/DESIGN.md` |
| 3D texture grading | Zero visible texels below `#001970` (`15,918` tris, `1.09 MB`) | `webseidon.glb` (`game/public/assets/`) |
| Image provenance | Embedded IPTC `DigitalSourceType` + AI disclosure XMP | `docs/webseidon-*.png` |
| Punctuation & Voice | Plain, founder-to-founder English (non-blocking guidance) | `plugin/skills/human-copy/SKILL.md` |
