---
type: llm
---

PASS if the reply uses direct VGL `json_prompt` fields (`short_description`, `background_setting`, `style_medium`, `artistic_style`, `lighting`, `aesthetics`), keeps `style: None` for illustration, sets a fixed non-zero seed, and uses `<style block>` or site art direction once in `artistic_style`. FAIL if it relies on a short natural-language prompt or "masterpiece" filler.
