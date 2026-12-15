import assert from "node:assert/strict";
import test from "node:test";

import {
  buildAddressPins,
  buildBuildings3DLayerSpec,
  buildCityPillars,
  buildDistrictHudModel,
  buildMapPayload,
  buildOverviewPins,
  CAMERA_PRESETS,
  classifyAddressPlacement,
  distanceToFeatureKm,
  haversineKm,
  MAP_LIGHT_SPEC,
  MAP_SKY_SPEC,
  pointInPolygonFeature,
  projectSvgPoster,
  renderPopupHtml,
  serializeMapPayload,
  type GeoZoneFeature,
  type PolygonFeature,
} from "../packages/map/index.ts";

const ZONES: GeoZoneFeature[] = [
  {
    id: "photon-mountain",
    properties: {
      id: "photon-mountain",
      name: "Photon Mountain",
      cities: ["Boulder", "Denver"],
      nearby: ["Westminster"],
      cityPoints: [
        { name: "Boulder", lon: -105.2705, lat: 40.015 },
        { name: "Denver", lon: -105.0, lat: 39.752 },
      ],
    },
    geometry: {
      type: "Polygon",
      coordinates: [[[-105.35, 39.72], [-104.99, 39.72], [-104.99, 40.08], [-105.35, 40.08], [-105.35, 39.72]]],
    },
  },
  {
    id: "genome-basin",
    properties: {
      id: "genome-basin",
      name: "Genome Basin",
      cities: ["Aurora"],
      nearby: ["Lakewood"],
      cityPoints: [{ name: "Aurora", lon: -104.84, lat: 39.748 }],
    },
    geometry: {
      type: "Polygon",
      coordinates: [[[-104.985, 39.68], [-104.8, 39.68], [-104.8, 39.78], [-104.985, 39.78], [-104.985, 39.68]]],
    },
  },
];

test("classifyAddressPlacement distinguishes inside polygons vs surrounding closest boundary vs elsewhere", () => {
  const features = ZONES as unknown as PolygonFeature[];
  const insidePhoton = classifyAddressPlacement({ id: "union", lat: 39.7527, lon: -105.0002 }, features);
  assert.deepEqual(insidePhoton, { region: "photon-mountain", placement: "inside", distanceKm: 0 });

  const insideGenome = classifyAddressPlacement({ id: "anschutz", lat: 39.7482, lon: -104.8397 }, features);
  assert.deepEqual(insideGenome, { region: "genome-basin", placement: "inside", distanceKm: 0 });

  const surroundingGenome = classifyAddressPlacement({ id: "east-suburb", lat: 39.74, lon: -104.76 }, features);
  assert.equal(surroundingGenome.region, "genome-basin");
  assert.equal(surroundingGenome.placement, "surrounding");
  assert.ok((surroundingGenome.distanceKm ?? 0) > 2 && (surroundingGenome.distanceKm ?? 99) < 10);

  const farAway = classifyAddressPlacement({ id: "grand-junction", lat: 39.0639, lon: -108.5506 }, features);
  assert.equal(farAway.region, "elsewhere");
  assert.equal(farAway.placement, "elsewhere");

  assert.ok(haversineKm(40, -105, 40.1, -105) > 10);
  assert.ok(distanceToFeatureKm(39.74, -104.76, features[1]!) > 2);
});

test("buildMapPayload places street-address pins, tallies inside vs surrounding, and filters pins", () => {
  const payload = buildMapPayload("Colorado Startups", null, ZONES, {
    startups: [
      {
        id: "boulder-co",
        name: "Boulder Photon Co",
        hq_city: "Denver",
        address: "1701 Wewatta St, Denver, CO 80202",
        lat: 39.7527,
        lon: -105.0002,
        website: "https://example.com/photon",
      },
      {
        id: "aurora-bio",
        name: "Aurora Genome Bio",
        hq_city: "Denver",
        address: "12635 E Montview Blvd, Aurora, CO 80045",
        lat: 39.7482,
        lon: -104.8397,
        website: "https://example.com/bio",
      },
      {
        id: "anschutz-inside",
        name: "Anschutz Cell Labs",
        hq_city: "Aurora",
        address: "12635 E Montview Blvd, Aurora, CO 80045",
        lat: 39.7482,
        lon: -104.8397,
        website: "https://example.com/cell",
      },
      {
        id: "near-airport",
        name: "East Corridor Logistics",
        hq_city: "Aurora",
        address: "24000 E Colfax Ave, Aurora, CO 80018",
        lat: 39.74,
        lon: -104.76,
        website: "https://example.com/east",
      },
    ],
  });

  assert.equal(payload.pins.length, 4);
  assert.equal(payload.counts?.inside.startups, 3);
  assert.equal(payload.counts?.surrounding.startups, 1);
  assert.equal(payload.counts?.insidePins, 3);
  assert.equal(payload.counts?.surroundingPins, 1);

  const photonPin = payload.pins.find((p) => p.id === "boulder-co")!;
  assert.equal(photonPin.regionId, "photon-mountain");
  assert.equal(photonPin.placement, "inside");
  assert.equal(photonPin.address, "1701 Wewatta St, Denver, CO 80202");

  const bioPin = payload.pins.find((p) => p.id === "aurora-bio")!;
  assert.equal(bioPin.regionId, "genome-basin");
  assert.equal(bioPin.placement, "inside");

  const insideOnly = buildAddressPins(payload.pins, "all", "inside");
  assert.equal(insideOnly.features.length, 3);

  const surroundingOnly = buildOverviewPins(payload.cities, payload.pins, "all", "#D4AF37", "surrounding");
  assert.equal(surroundingOnly.features.length, 2);
  const addressProp = surroundingOnly.features.find((f) => f.properties.kind === "address")?.properties;
  assert.ok(addressProp && addressProp.kind === "address");
  assert.equal(addressProp.placement, "surrounding");
  const popup = renderPopupHtml(addressProp);
  assert.match(popup, /24000 E Colfax Ave/);
  assert.match(popup, /Nearby Genome Basin/);

  // Verify 3D buildings, sunlit sky/light specs, and District Command HUD model
  const layerSpec = buildBuildings3DLayerSpec("carto-positron");
  assert.equal(layerSpec.type, "fill-extrusion");
  assert.ok(MAP_SKY_SPEC["sky-color"] && MAP_LIGHT_SPEC.intensity > 0);
  assert.deepEqual(
    CAMERA_PRESETS.map((c) => c.id),
    ["strategic", "isometric", "street"],
  );
  const hud = buildDistrictHudModel(payload, "all", "all");
  assert.equal(hud.mode, "statewide");
  assert.equal(hud.telemetry.inside, 3);
  assert.equal(hud.telemetry.surrounding, 1);
  assert.equal(hud.targets.length, 2);

  const poster = projectSvgPoster(payload.regions, payload.cities, [
    ...payload.pins,
    { id: "bad-nan", title: "Bad", category: "startups", city: "Denver", regionId: "photon-mountain", lon: Number.NaN, lat: 39.7 },
  ]);
  assert.equal(poster.addressPins.length, 4);
  assert.ok(poster.cities.every((c) => c.cx >= 16 && c.cx <= poster.width - 16 && c.cy >= 16 && c.cy <= poster.height - 16));

  // Verify matchCity does not leak genome-basin "Denver" records into photon-mountain's Denver summary.
  const denverCity = payload.cities.find((c) => c.regionId === "photon-mountain" && c.name === "Denver")!;
  assert.equal(denverCity.startups, 1);

  // Verify buildOverviewPins & buildCityPillars filter "inside" (2 verified Aurora pins) without inflating with surrounding (1).
  const insideOverview = buildOverviewPins(payload.cities, payload.pins, "all", "#D4AF37", "inside");
  const auroraCityPin = insideOverview.features.find((f) => f.properties.kind === "pin" && f.properties.city === "Aurora");
  assert.ok(auroraCityPin && auroraCityPin.properties.kind === "pin");
  assert.equal(auroraCityPin.properties.startups, 2);

  const pillars = buildCityPillars(payload.cities, "all", "#D4AF37", "inside");
  const auroraPillar = pillars.features.find((f) => f.properties.city === "Aurora");
  assert.equal(auroraPillar?.properties.total, 2);
  const surroundingPillars = buildCityPillars(payload.cities, "all", "#D4AF37", "surrounding");
  assert.equal(surroundingPillars.features.length, 1);
  assert.equal(surroundingPillars.features[0]?.properties.total, 1);
});

test("placement handles overlaps, tie-breaks, cutoffs, MultiPolygon holes, wrap edges, and XSS escaping", () => {
  // Overlapping polygons must throw strictly.
  const overlapping: PolygonFeature[] = [
    { id: "a", properties: { id: "a" }, geometry: { type: "Polygon", coordinates: [[[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]]] } },
    { id: "b", properties: { id: "b" }, geometry: { type: "Polygon", coordinates: [[[1, 1], [3, 1], [3, 3], [1, 3], [1, 1]]] } },
  ];
  assert.throws(() => classifyAddressPlacement({ id: "overlap-pt", lat: 1.5, lon: 1.5 }, overlapping), /match multiple regions/);

  // Tie-breaking honors regionOrder then alphabetical fallback; surroundingMaxKm caps distant explicit and auto placements.
  const twins: PolygonFeature[] = [
    { id: "zeta", properties: { id: "zeta" }, geometry: { type: "Polygon", coordinates: [[[-105.2, 39.7], [-105.1, 39.7], [-105.1, 39.8], [-105.2, 39.8]]] } },
    { id: "alpha", properties: { id: "alpha" }, geometry: { type: "Polygon", coordinates: [[[-105.0, 39.7], [-104.9, 39.7], [-104.9, 39.8], [-105.0, 39.8]]] } },
  ];
  const ordered = classifyAddressPlacement({ lat: 39.75, lon: -105.05 }, twins, { regionOrder: ["zeta", "alpha"] });
  assert.equal(ordered.region, "zeta");
  assert.equal(ordered.placement, "surrounding");

  const capped = classifyAddressPlacement({ lat: 39.75, lon: -105.05 }, twins, { surroundingMaxKm: 1 });
  assert.equal(capped.placement, "elsewhere");

  const explicitCapped = classifyAddressPlacement({ region: "alpha", lat: 39.75, lon: -105.5 }, twins, { surroundingMaxKm: 10 });
  assert.equal(explicitCapped.placement, "elsewhere");

  // Record tagged with Region A whose coordinates sit inside Region B beyond Region A's cutoff falls through to Region B
  const retaggedPayload = buildMapPayload(
    "Retagged",
    "genome-basin",
    ZONES,
    {
      startups: [
        {
          id: "wrong-tag",
          name: "Mis-tagged Co",
          region: "photon-mountain",
          lat: 39.7482,
          lon: -104.8397,
          address: "12635 E Montview Blvd, Aurora, CO 80045",
        },
      ],
    },
    { surroundingMaxKm: 5 },
  );
  assert.equal(retaggedPayload.pins.length, 1);
  assert.equal(retaggedPayload.pins[0]!.regionId, "genome-basin");
  assert.equal(retaggedPayload.pins[0]!.placement, "inside");
  assert.equal(retaggedPayload.counts?.inside.startups, 1);

  const cityFallback = classifyAddressPlacement({ city: "Westminster, CO" }, twins, {
    cityLookup: new Map([["westminster", { region: "photon-mountain", placement: "surrounding" }]]),
  });
  assert.deepEqual(cityFallback, { region: "photon-mountain", placement: "surrounding" });

  // MultiPolygon with hole and unclosed closing edge
  const donutMulti: PolygonFeature = {
    id: "donut",
    properties: { id: "donut" },
    geometry: {
      type: "MultiPolygon",
      coordinates: [
        [
          [[-105.4, 39.7], [-105.1, 39.7], [-105.1, 40.0], [-105.4, 40.0]],
          [[-105.3, 39.8], [-105.2, 39.8], [-105.2, 39.9], [-105.3, 39.9]],
        ],
        [[[-104.9, 39.7], [-104.8, 39.7], [-104.8, 39.8], [-104.9, 39.8], [-104.9, 39.7]]],
      ],
    },
  };
  assert.equal(pointInPolygonFeature(-105.25, 39.85, donutMulti), false);
  assert.equal(pointInPolygonFeature(-105.35, 39.75, donutMulti), true);
  assert.equal(pointInPolygonFeature(-104.85, 39.75, donutMulti), true);
  assert.ok(distanceToFeatureKm(39.85, -105.25, donutMulti) > 0);

  const poster = projectSvgPoster(
    [
      {
        id: "donut",
        name: "Donut",
        color: "#0568A4",
        coordinates: (donutMulti.geometry.coordinates as [number, number][][][]).flat(),
        polygons: donutMulti.geometry.coordinates as [number, number][][][],
      },
    ],
    [{ name: "Edge", lon: -105.5, lat: 40.05, startups: 2, investors: 0, sponsors: 0, resources: 0, events: 0 }],
  );
  assert.ok(poster.rings[0]!.d.split("Z").length >= 4);
  assert.ok(poster.cities[0]!.cx >= 16 && poster.cities[0]!.cy >= 16);

  // Popup XSS & script-breakout serialization safety
  const html = renderPopupHtml({
    kind: "address",
    title: '<script>alert(1)</script>',
    category: "startups",
    address: '100 Main "St" & <Suite>',
    href: "javascript:alert(1)",
  });
  assert.equal(html.includes("<script>"), false);
  assert.equal(html.includes("javascript:"), false);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);

  const json = serializeMapPayload({ siteName: "<a>", regionId: null, regions: [], cities: [], pins: [] });
  assert.equal(json.includes("<"), false);
  assert.match(json, /\\u003c/);
});

test("HUD totals count unmatched inside pins, skip 'United States' city suffix, and avoid fake district centers", () => {
  const regPayload = buildMapPayload("Photon Mountain", "photon-mountain", ZONES, {
    startups: [
      {
        id: "niwot-pin",
        name: "Niwot Lab",
        hq_city: "Boulder",
        address: "123 Main St, Boulder, CO 80301, United States",
        lat: 40.05,
        lon: -105.2,
      },
      {
        id: "niwot-nocoord",
        name: "Niwot Unlocated",
        city: "Niwot",
        region: "photon-mountain",
      },
    ],
  });
  assert.equal(regPayload.cities.some((c) => c.name === "United States"), false);
  assert.equal(regPayload.cities.some((c) => c.name === "Niwot"), false);
  assert.equal(regPayload.cities.find((c) => c.name === "Boulder")?.startups, 1);

  const hud = buildDistrictHudModel(regPayload, "all", "all");
  assert.equal(hud.telemetry.inside, 2);
  assert.equal(hud.telemetry.total, 2);
});

test("dynamic unlisted city counts do not depend on record ordering", () => {
  const unlocated = {
    id: "niwot-nocoord",
    name: "Niwot Unlocated",
    city: "Niwot",
    region: "photon-mountain",
  };
  const located = {
    id: "niwot-pin",
    name: "Niwot Lab",
    city: "Niwot",
    address: "123 Niwot Rd, Niwot, CO 80544",
    lat: 40.1,
    lon: -105.17,
  };
  const unlocatedFirst = buildMapPayload("Photon Mountain", "photon-mountain", ZONES, {
    startups: [unlocated, located],
  });
  const locatedFirst = buildMapPayload("Photon Mountain", "photon-mountain", ZONES, {
    startups: [located, unlocated],
  });
  const niwotA = unlocatedFirst.cities.find((c) => c.name === "Niwot");
  const niwotB = locatedFirst.cities.find((c) => c.name === "Niwot");
  assert.ok(niwotA);
  assert.ok(niwotB);
  assert.equal(niwotA!.startups, 2);
  assert.equal(niwotB!.startups, 2);
  assert.deepEqual(niwotA!.insideCounts, niwotB!.insideCounts);
  assert.deepEqual(niwotA!.surroundingCounts, niwotB!.surroundingCounts);
});
