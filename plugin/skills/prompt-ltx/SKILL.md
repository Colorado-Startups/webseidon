---
name: prompt-ltx
description: "How to prompt Lightricks LTX-2.5 and LTXV for video: shot paragraphs, image-to-video motion rules, camera keywords, loop settings, and a site style block. Read before every LTX render."
---

# Prompting LTX-2.5

Write one present-tense shot paragraph (4 to 8 sentences, under 200 words) where every sentence moves something.

## Paragraph order and rules

| Step | Content |
| --- | --- |
| 1 Core action | Name the main motion first in one literal sentence |
| 2 Framing & light | Shot size (`medium`, `wide`), setting, one coherent light source |
| 3 Paced beats | What moves, how fast, in sequence (no extra pauses inserted by the model) |
| 4 Physical cues | Show emotion through gesture; put any dialogue in quotes |
| 5 Camera move | `follows`, `tracks`, `pans across`, `circles around`, `tilts upward`, `pushes in`, `pulls back`, `static frame` |
| 6 Audio | Ambient or SFX cue when generating audio-video |

## Image to video and loops

| Topic | Rule |
| --- | --- |
| Input crop | Match target aspect ratio before upload; Space centre-crops |
| On-model motion | Name the subject once in the source picture's words, pin gaze direction, then write motion only (inferred) |
| Loops (inferred) | Slow cyclic motion, gentle orbit, end with "returns to the starting pose", crossfade 0.5s or reverse-loop |

## Settings (`Lightricks/LTX-2.5` Space / Hugging Face ZeroGPU / ComfyUI)

| Setting | Value |
| --- | --- |
| Dimensions & FPS | Width/height divisible by 32 (`short side 832` i2v); `8n+1` frames at 24 fps (`121` = 5 s) |
| Pipeline | Distilled ZeroGPU Space uses 8 + 3 steps, guidance 1.0; turn `enhance_prompt` off for static-frame loops |
| Negative prompt | Space hard-codes anti-3D words; use full ComfyUI/API pipeline with custom static-frame negative below |

## Your site's style block

Keep your site's look identical to FIBO in `<style block>`:

> her `<style block>` look unchanged

## Example: 5 s hero loop (original character only)

> A medium shot of the sea sorceress from the image idles in place, her `<style block>` look unchanged. Her serpent tail slowly coils and uncoils, scales catching soft light. Flowing hair and fins sway in an even rhythm while her trident crystal pulses gently. The camera orbits a few degrees and eases back so her pose returns to the opening frame. Calm underwater hum.

```text
blurry, flickering, jitter, camera shake, fast motion, scene cut, zoom, new objects, extra limbs, deformed face, fused fingers, changing outfit, washed out colours, photorealistic skin, text, watermark, logo
```

Sources (2026-11-24): Lightricks LTX-2.5 prompt guide, `Lightricks/LTX-2` repo, `Lightricks/LTX-2.5` Space `app.py`.
