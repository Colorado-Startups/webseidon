---
name: prompt-voice
description: "How to generate, normalize, and extract peak envelopes for open-weight speech audio using Fish Audio Speech. Read before generating character lines or ambient narration."
---

# Prompting voice lines

Use open-weight speech models (`fishaudio/fish-speech` or Fish Audio S1 on Hugging Face Spaces or local weights) to keep character voice lines reproducible at zero marginal spend.

## Voice design rules

| Rule | Purpose |
| --- | --- |
| `<style block>` acoustic profile | Define timbre, pace, and atmosphere once before generating lines |
| Expressive tags (`[calm]`, `[warm]`) | Keep inline emotion markers consistent across takes inside a character sheet |
| Multi-take short clips (`1.5 s` to `5 s`) | Generate 3 distinct lines per speaker rather than one long monologue |
| Real speech threshold (`> -24 dBFS`) | Reject near-silent stubs (`-90 dBFS`) and normalize finished speech to `-16 LUFS` |

## Waveform and playback preparation

| Step | Output | Why |
| --- | --- | --- |
| Measure integrated loudness via `ffmpeg` | Loudness log | Guarantees audible playback alongside UI effects |
| Encode mono or stereo MP3 (`128 kbps` CBR) | Compact `.mp3` | Keeps audio assets small under same-origin budgets |
| Sample `48` RMS peak bins (`0..1`) | Sidecar `.json` | Renders accessible static SVG waveform bars with zero runtime analyser overhead |

## Your site's style block

Record timbre, pacing, and acoustic environment once in `<style block>` and replace it below:

> `<style block>`

```text
Style: <style block>
Line: "[calm][warm] Every world begins with a single lantern and a steady hand."
```

Sources (2026-11-29): `fishaudio/fish-speech` docs, FFmpeg loudnorm filter reference.
