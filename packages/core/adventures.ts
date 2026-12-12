/**
 * 8-Branch Post-Setup Adventure Skill Tree across Craft, Reach, and Fortress Wings (F through K).
 */

export type AdventureWing = 'craft' | 'reach' | 'fortress';

export interface AdventureStep {
  readonly id: string;
  readonly label: string;
  readonly outputFile: string;
}

export interface Adventure {
  readonly id: string;
  readonly order: number;
  readonly wing: AdventureWing;
  readonly requirement: string;
  readonly title: string;
  readonly summary: string;
  readonly bossId: string;
  readonly xpReward: number;
  readonly steps: readonly AdventureStep[];
}

export const ADVENTURE_WINGS: readonly { readonly id: AdventureWing; readonly label: string; readonly summary: string }[] = [
  { id: 'craft', label: 'Craft Wing', summary: 'Structure, light-first Theme, and Brand Guidelines.' },
  { id: 'reach', label: 'Reach Wing', summary: 'Technical SEO and Answer Engine Optimization (AEO / /mcp).' },
  { id: 'fortress', label: 'Fortress Wing', summary: 'CSP Security, Custom Domain / DNSSEC, and Launch Governance.' },
];

export const ADVENTURES: readonly Adventure[] = [
  {
    id: 'adv-structure',
    order: 1,
    wing: 'craft',
    requirement: 'F',
    title: 'Website Structure',
    summary: 'Assign one outcome and one signature move per URL, then generate semantic Astro routes.',
    bossId: 'siren-secrets',
    xpReward: 120,
    steps: [
      { id: 'struct-roles', label: 'Define Home, Product, Pricing, and Docs page roles', outputFile: 'docs/page-roles.md' },
      { id: 'struct-nav', label: 'Lock clean semantic landmarks and zero orphan grid rows', outputFile: 'src/layouts/BaseLayout.astro' },
    ],
  },
  {
    id: 'adv-theme',
    order: 2,
    wing: 'craft',
    requirement: 'G',
    title: 'Website Theme',
    summary: 'Configure Colorado Light (#001970 ink floor), accessible contrast, type scale, and Pause Motion.',
    bossId: 'leviathan-lag',
    xpReward: 140,
    steps: [
      { id: 'theme-tokens', label: 'Lock #001970 ink floor and WCAG AA light surface tokens', outputFile: 'src/styles/tokens.css' },
      { id: 'theme-motion', label: 'Wire Pause motion button with prefers-reduced-motion persistence', outputFile: 'src/components/MotionToggle.astro' },
    ],
  },
  {
    id: 'adv-brand',
    order: 3,
    wing: 'craft',
    requirement: 'H',
    title: 'Brand Guidelines',
    summary: 'Codify voice rules, zero em dashes, AI disclosures, and <25k-tri GLB asset provenance.',
    bossId: 'siren-secrets',
    xpReward: 140,
    steps: [
      { id: 'brand-design', label: 'Write DESIGN.md + art record + zero em-dash voice rules', outputFile: 'DESIGN.md' },
      { id: 'brand-disclosure', label: 'Add transparent AI provenance and XMP metadata checks', outputFile: 'docs/art-record.md' },
    ],
  },
  {
    id: 'adv-seo',
    order: 4,
    wing: 'reach',
    requirement: 'I',
    title: 'SEO Mastery',
    summary: 'Ship canonical meta, OpenGraph, sitemap.xml, Organization JSON-LD, <=15 KB JS, and CLS <= 0.1.',
    bossId: 'hydra-bloat',
    xpReward: 180,
    steps: [
      { id: 'seo-meta', label: 'Generate canonical tags, OpenGraph metadata, and @astrojs/sitemap', outputFile: 'astro.config.mjs' },
      { id: 'seo-cwv', label: 'Verify startup JS <= 15 KB gzip and Lighthouse Performance >= 95', outputFile: 'tests/e2e/budget.spec.ts' },
    ],
  },
  {
    id: 'adv-aeo',
    order: 5,
    wing: 'reach',
    requirement: 'J',
    title: 'AEO & AI Findability',
    summary: 'Serve /llms.txt, /llms-full.txt, read-only /mcp, server.json, FAQPage schema, and 40-60w answers.',
    bossId: 'phantom-fog',
    xpReward: 220,
    steps: [
      { id: 'aeo-llms', label: 'Publish /llms.txt, /llms-full.txt, and open AI crawler robots.txt', outputFile: 'src/pages/llms.txt.ts' },
      { id: 'aeo-mcp', label: 'Expose read-only /mcp + server.json + FAQPage JSON-LD schema', outputFile: 'server.json' },
    ],
  },
  {
    id: 'adv-security',
    order: 6,
    wing: 'fortress',
    requirement: 'K',
    title: 'Security & Privacy Shield',
    summary: 'Enforce strict SHA-256 script CSP, zero secrets in git, same-origin assets, and GPC/DNT privacy.',
    bossId: 'siren-secrets',
    xpReward: 160,
    steps: [
      { id: 'sec-csp', label: 'Generate deterministic SHA-256 CSP hashes and public/_headers', outputFile: 'public/_headers' },
      { id: 'sec-privacy', label: 'Verify zero third-party trackers, stripped EXIF, and GPC support', outputFile: 'tests/e2e/origin.spec.ts' },
    ],
  },
  {
    id: 'adv-domain',
    order: 7,
    wing: 'fortress',
    requirement: 'K',
    title: 'Custom Domain, DNSSEC & Email',
    summary: 'Connect custom domain on Cloudflare, enable DNSSEC, and verify SPF, DKIM, and DMARC records.',
    bossId: 'kraken-drift',
    xpReward: 160,
    steps: [
      { id: 'dom-dns', label: 'Route custom domain with scoped run_worker_first ["/mcp", "/api/*"]', outputFile: 'wrangler.jsonc' },
      { id: 'dom-dnssec', label: 'Enable DNSSEC and verify SPF/DKIM/DMARC mail posture', outputFile: 'docs/dns-checklist.md' },
    ],
  },
  {
    id: 'adv-launch',
    order: 8,
    wing: 'fortress',
    requirement: 'K',
    title: 'Launch Loop & Repo Governance',
    summary: 'Enable Workers Preview URLs, GitHub Project Board, Visual Wiki, and Weekly Flame cadence.',
    bossId: 'phantom-fog',
    xpReward: 180,
    steps: [
      { id: 'launch-board', label: 'Initialize GitHub Project Board and Mermaid Visual Wiki', outputFile: 'docs/wiki/Home.md' },
      { id: 'launch-preview', label: 'Enable pre-merge Workers Preview URLs and Weekly Flame checks', outputFile: '.github/workflows/deploy.yml' },
    ],
  },
];

export function validAdventureStepIds(): Set<string> {
  return new Set(ADVENTURES.flatMap((a) => a.steps.map((s) => s.id)));
}

export function evaluateAdventures(completedSteps: readonly string[]): {
  readonly adventures: readonly (Omit<Adventure, 'steps'> & {
    readonly completedCount: number;
    readonly totalCount: number;
    readonly completed: boolean;
    readonly steps: readonly (AdventureStep & { readonly done: boolean })[];
  })[];
  readonly adventureXp: number;
  readonly completedAdventures: number;
} {
  const doneSet = new Set(completedSteps);
  let adventureXp = 0;
  let completedAdventures = 0;

  const adventures = ADVENTURES.map((adv) => {
    const steps = adv.steps.map((s) => ({ ...s, done: doneSet.has(s.id) }));
    const completedCount = steps.filter((s) => s.done).length;
    const completed = completedCount === steps.length;
    if (completed) {
      adventureXp += adv.xpReward;
      completedAdventures += 1;
    }
    return {
      ...adv,
      completedCount,
      totalCount: steps.length,
      completed,
      steps,
    };
  });

  return { adventures, adventureXp, completedAdventures };
}
