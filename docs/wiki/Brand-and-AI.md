# Brand & AI Provenance

All official Webseidon assets originate from the 2026-12-10 owner IP transfer recorded in [NOTICE](../../NOTICE) and conform to `Colorado-Startups/brand`:

| Check | Requirement | Tool / Record |
|---|---|---|
| Light-only palette | `#FFFFFF` / `#EBF5FE` surface, `#001970` darkest color | `templates/design/DESIGN.md` |
| 3D texture grading | Zero visible texels below `#001970` (`15,918` tris, `1.09 MB`) | `Brand/tools/check_glb.py` |
| Image provenance | Embedded IPTC `DigitalSourceType` + AI disclosure XMP | `docs/webseidon-*.png` |
| Punctuation | Zero Unicode em dashes and zero spaced en dashes | `tools/check_dashes.py` |
