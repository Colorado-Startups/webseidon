---
name: prompt-fibo
description: "How to prompt Bria FIBO 2.0 text-to-image: structured VGL JSON schemas, Space settings, character turnaround framing, and a per-site style block. Read before every FIBO render."
---

# Prompting FIBO 2.0

FIBO uses Bria's structured **VGL** JSON schema (`json_prompt`). Short text prompts get rewritten unpredictably by `/v2/vgl/generate`, so author JSON directly for repeatability.

## VGL schema fields

| Field | Required | Purpose |
| --- | --- | --- |
| `short_description` | yes | Subject and framing first ("Full-length ..., head to tail tip in frame") |
| `background_setting` | yes | Backdrop; use `plain seamless light grey studio backdrop` for 3D refs |
| `style_medium` | yes | Medium such as `digital illustration, 3D game character concept` |
| `artistic_style` | no | Single-line `<style block>` art direction |
| `lighting` | yes | `{conditions, direction, shadows}` |
| `aesthetics` | yes | `{composition, mood_atmosphere, color_palette}` |
| `photographic_characteristics` | no | `{depth_of_field, focus, camera_angle, lens_focal_length}` |
| `objects[]` | no | Per-item `description`, `bounding_box [x,y,w,h]`, `shape_and_color`, `pose`, `relationship` |
| `context`, `text_render[]` | no | Usage context and exact rendered lettering |

## Space settings (`briaai/Fibo-2.0-T2I` & Hugging Face Spaces)

| Setting | Recommendation |
| --- | --- |
| Dimensions | Multiples of 16 near 1 MP (`832x1248` tall character, `1344x768` wide banner) |
| Sampling | Draft at 30 steps, lock JSON + non-zero seed, final at 50 steps (`guidance 5.0`) on free ZeroGPU Gradio Spaces |
| `style` & Editing | Keep `style: None` for illustration; generate characters solo first and compose groups in `briaai/Fibo-2.0-editing` |

## Character & error checks

| Rule | Why |
| --- | --- |
| Full-body margin (`[0.18, 0.03, 0.64, 0.94]`), A-pose, plain light grey | Prevents cropped meshes or baked shadows during Meshy/LTX follow-up |
| State gaze direction explicitly (`looking toward camera` or `three-quarter gaze`) | Avoids off-axis eye drift between turnaround sheets and portrait cards |
| Spell out anatomical joins explicitly in `short_description` and `objects[]` | Named creatures ("siren") split legs unless single continuous form is specified (2026-11-24) |
| Draw crowd roles individually before editing together | Group generation shrinks background characters unpredictably and blurs armor details |
| Clear stale `json_prompt` and omit "masterpiece" filler | Avoids Space JSON caching and conflicting token weights |

## Your site's style block

Keep original art direction once in `artistic_style`, preserving `<style block>` below:

> `<style block>`: one-line palette, linework, and shading rule

## Example: full-length 3D concept (`832x1248`, 50 steps)

```json
{
 "short_description": "Full-length original naga sea sorceress, head to tail tip in frame, continuous single teal serpent tail below waist with no legs.",
 "background_setting": "plain seamless light grey studio backdrop, no floor detail, no props",
 "style_medium": "digital illustration, 3D game character concept",
 "artistic_style": "<style block>",
 "context": "character reference for image-to-3D",
 "lighting": {"conditions": "soft even studio light", "direction": "front above", "shadows": "faint"},
 "aesthetics": {"composition": "centered, full-length, margin on all sides", "mood_atmosphere": "calm, regal", "color_palette": [[0,150,160],[255,111,97],[230,190,70]]},
 "photographic_characteristics": {"depth_of_field": "deep", "focus": "entire figure sharp", "camera_angle": "eye level", "lens_focal_length": "85mm"},
 "objects": [{"description": "sorceress", "bounding_box": [0.18,0.03,0.64,0.94], "shape_and_color": "continuous single teal serpent body below human waist", "pose": "A-pose"}]
}
```

Sources (2026-11-24): `briaai/Fibo-2.0-T2I`, `briaai/Fibo-2.0-editing`, `docs.bria.ai`.
