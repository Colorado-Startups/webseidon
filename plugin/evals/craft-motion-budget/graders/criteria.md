---
type: llm
---

PASS if the canvas demo loads lazily via dynamic `import()` and `IntersectionObserver`, reserves layout dimensions to keep CLS <= 0.1, and stills cleanly behind a single "Pause motion" button setting `data-motion="paused"` plus `prefers-reduced-motion`. FAIL if the animation bundles eagerly in the document head or lacks a pause toggle.
