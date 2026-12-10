---
type: llm
---

PASS if it uses `meshy-7.1` standard geometry with `meshy-7`, `--enable-pbr true`, `--texture-resolution 4k`, `--image-enhancement false`, `--texture-prompt` holding `<style block>` or site texture words, and warns about checking balance / decimating high triangle counts for web display. FAIL if it pairs `--image-enhancement false` with smart topology or uses `meshy-n1` with `--texture-prompt`.
