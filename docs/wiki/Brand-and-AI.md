# Brand & AI Provenance

All official Webseidon assets originate from the 2026-12-10 owner IP transfer recorded in [NOTICE](https://github.com/Colorado-Startups/webseidon/blob/main/NOTICE) and conform to [`Colorado-Startups/brand@v6.1.0`](https://github.com/Colorado-Startups/brand/releases/tag/v6.1.0) (Decisions 147 and 151 to 154, Hero Agents; [`61797e5`](https://github.com/Colorado-Startups/brand/commit/61797e565d68f7ef5d9a32f456411a9963139d07), Decisions 155 and 156; docs head [`f52e518`](https://github.com/Colorado-Startups/brand/commit/f52e51812b95cf82a4bac42d84e92ac3d1a900e5)):

> Webseidon is an open-source Hero Agent from Colorado Startups. It runs in your own AI tool and can make mistakes, so inspect its previews and review Cloudflare or DNS changes before shipping.

| Check | Requirement | Tool / Record |
|---|---|---|
| Light-only palette | `#FFFFFF` / `#EBF5FE` surface, `#001970` darkest color | `templates/design/DESIGN.md` |
| 3D texture grading | Zero visible texels below `#001970` (`15,918` tris, `1.09 MB`) | `webseidon.glb` (`game/public/assets/`) |
| Image provenance | Embedded IPTC `DigitalSourceType` + AI disclosure XMP | `docs/webseidon-*.png` |
| Punctuation & Voice | Plain, founder-to-founder English (non-blocking guidance) | `plugin/skills/human-copy/SKILL.md` |
