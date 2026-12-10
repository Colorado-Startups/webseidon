---
name: prompt-meshy
description: "How to get a good 3D model from Meshy: the input picture, text and texture prompts, hero or game settings, rigging limits and a style block per site. Read before any Meshy spend."
---

# Prompting Meshy

Use `meshy-3d-generation` (`meshy-dev/meshy-3d-agent`) or the Meshy MCP tools to run jobs. Fix and approve the concept picture (`prompt-fibo`) before spending credits.

## Input and text prompt rules

| Surface | Rule | Avoid |
| --- | --- | --- |
| Reference image | One whole subject, `>= 1040 px`, near orthographic, even light, plain backdrop | Hard shadows, cropping, cluttered floors |
| CLI enhancement | Pass `--image-enhancement false` on standard geometry only | Smart topology rejects that flag |
| Text & texture | Subject, material, art style, 3 to 6 core details (`--texture-prompt` on `meshy-7` only) | `art_style`, `symmetry_mode`, smoke/particles |

## Hero vs game settings

| Target | Geometry | Texture | Notes |
| --- | --- | --- | --- |
| Viewer hero | `meshy-7.1` standard | `meshy-7` PBR 4k + texture prompt | 1.7 M triangles observed (2026-11-24); decimate for web |
| Game asset | `meshy-t2.5` smart, `--target-polycount` 100..30,000 per docs.meshy.ai | `meshy-n1` (2k base colour from image) | Set `--pose-mode a-pose` or `t-pose` |

## Rigging limits

| Asset shape | Rig behavior | Action |
| --- | --- | --- |
| Biped or quadruped | Auto-rigged in A/T pose facing `+Z` GLB | Inspect skin weights after rig |
| Naga, winged, robed | Outside documented biped limbs (inferred) | Rig chest/arms as biped; build tail chains in Blender |

## Post-Meshy cleanup

| Step | Tool / Target | Action |
| --- | --- | --- |
| Mesh decimation | Blender or `gltf-transform optimize` (`< 25k` tris web target) | Reduce multi-million-triangle hero GLBs before bundling |
| Modular props | Blender socket or Three.js hand-bone attach | Keep handheld staves or shields separate rather than fused |
| Mesh hygiene | Inspect normals, A/T-pose symmetry, and `KTX2`/2K textures | Verify origin sits cleanly at feet (`y = 0`) before WebGL load |

## Your site's style block

Put materials, brushwork, colour, and negative material words once in `<style block>` and replace it below:

> `<style block>` texture

## Commands

```bash
meshy image-to-3d create --image-url model.png --model-type standard --texture-model meshy-7 --enable-pbr true --texture-resolution 4k --pose-mode a-pose --image-enhancement false --texture-prompt "<style block> texture" --target-formats glb --async --format json --no-update-check
meshy image-to-3d create --image-url model.png --model-type smart-topology --target-polycount 15000 --texture-model meshy-n1 --pose-mode a-pose --target-formats glb --async --format json --no-update-check
```

Check live pricing before running; one test run on 2026-11-24 cost 30 (hero), 15 (game), 5 (rig) credits. Sources (2026-11-24): docs.meshy.ai, `meshy` CLI 0.8.8.
