import assert from "node:assert/strict";
import test from "node:test";

import {
  buildAddressPins,
  buildMapPayload,
  buildOverviewPins,
  classifyAddressPlacement,
  distanceToFeatureKm,
  haversineKm,
  projectSvgPoster,
  renderPopupHtml,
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

  assert.equal(payload.pins.length, 3);
  assert.equal(payload.counts?.inside.startups, 2);
  assert.equal(payload.counts?.surrounding.startups, 1);
  assert.equal(payload.counts?.insidePins, 2);
  assert.equal(payload.counts?.surroundingPins, 1);

  const photonPin = payload.pins.find((p) => p.id === "boulder-co")!;
  assert.equal(photonPin.regionId, "photon-mountain");
  assert.equal(photonPin.placement, "inside");
  assert.equal(photonPin.address, "1701 Wewatta St, Denver, CO 80202");

  const bioPin = payload.pins.find((p) => p.id === "aurora-bio")!;
  assert.equal(bioPin.regionId, "genome-basin");
  assert.equal(bioPin.placement, "inside");

  const insideOnly = buildAddressPins(payload.pins, "all", "inside");
  assert.equal(insideOnly.features.length, 2);

  const surroundingOnly = buildOverviewPins(payload.cities, payload.pins, "all", "#D4AF37", "surrounding");
  assert.equal(surroundingOnly.features.length, 1);
  const firstProp = surroundingOnly.features[0]!.properties;
  assert.equal(firstProp.kind, "address");
  if (firstProp.kind === "address") {
    assert.equal(firstProp.placement, "surrounding");
    const popup = renderPopupHtml(firstProp);
    assert.match(popup, /24000 E Colfax Ave/);
    assert.match(popup, /Surrounding Genome Basin/);
  }

  const poster = projectSvgPoster(payload.regions, payload.cities, payload.pins);
  assert.equal(poster.addressPins.length, 3);
  assert.ok(poster.cities.every((c) => c.cy >= 16 && c.cy <= poster.height - 16));
});
