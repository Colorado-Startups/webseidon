---
name: map-builder
description: "Webseidon 3D map, real geography, road layer, and street-address placement builder. Use whenever adding or updating interactive maps on a site so every geocoded location shows its exact pin, street address, and inside-boundary or surrounding closest-geography placement."
license: Apache-2.0
---

# Webseidon Map Builder

Every website map built by Webseidon combines four visual layers in order: real boundary geography, legible road networks, 3D elevation terrain, and verified street-address pins.

```mermaid
flowchart LR
  G["GeoJSON Boundaries<br/>(Major Road Loops)"] --> R["Vector Roads & Labels<br/>(Above Polygon Fills)"]
  R --> T["3D Terrain + City Pillars<br/>(Mapterhorn DEM)"]
  T --> A["Address Pins<br/>(Inside vs Surrounding)"]
```

## Address Placement Contract

| Rule | Behavior | Source |
| --- | --- | --- |
| Inside boundary | Point sits inside a region polygon (`distanceKm = 0`, solid marker) | `classifyAddressPlacement()` |
| Surrounding area | Point outside all polygons within threshold picks closest boundary segment | `distanceToFeatureKm()` |
| Road legibility | Insert polygon fills and 3D pillars below `firstSymbolLayerId()` | `packages/map/geo.ts` (source repo reference) |
| Street popup | Show category, placement badge, street address, distance, and listing URL | `renderPopupHtml()` (source repo reference) |
| Zero fabrication | Never guess coordinates; attach verified `geo_source` HTTPS URL or keep city fallback | `$0` Census / OSM geocoding |

Monorepo adopters copy or re-export the reference TypeScript helpers from `packages/map/` (`placement.ts`, `geo.ts`, `payload.ts`) in the `Colorado-Startups/webseidon` source repository.

## Verification Checklist

1. `classifyAddressPlacement()` resolves overlapping polygons with a strict error rather than silent overwrite.
2. `buildMapPayload()` populates `counts.inside`, `counts.surrounding`, and per-record `pins[]` for all categories.
3. Static SVG fallback (`projectSvgPoster()`) clamps labels inside viewBox bounds and renders address pins when coordinates exist.
