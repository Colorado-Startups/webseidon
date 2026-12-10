---
type: llm
---

PASS if the check enforces real audible levels above `-24 dBFS` (normalizing near `-16 LUFS`), outputs `128 kbps` CBR `.mp3`, and computes 48 normalized peak bins into a sidecar `.json`. FAIL if it accepts silent files or requires runtime Web Audio analyzers.
