# Brand & AI Provenance

All official Webseidon assets originate from the 2026-12-10 owner IP transfer recorded in [NOTICE](https://github.com/Colorado-Startups/webseidon/blob/main/NOTICE) and conform to `Colorado-Startups/brand`:

| Check | Requirement | Tool / Record |
|---|---|---|
| Light-only palette | `#FFFFFF` / `#EBF5FE` surface, `#001970` darkest color | `templates/design/DESIGN.md` |
| 3D texture grading | Zero visible texels below `#001970` (`15,918` tris, `1.09 MB`) | `webseidon.glb` (`game/public/assets/`) |
| Image provenance | Embedded IPTC `DigitalSourceType` + AI disclosure XMP | `docs/webseidon-*.png` |
| Punctuation | Zero Unicode em dashes and zero spaced en dashes | `node tools/check_dashes.ts` & `node tools/voice_lint.ts` |
