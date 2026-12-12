/**
 * Deterministic Workers Preview URL generator for pre-merge AI visual verification (#5).
 * Stateless & zero-token so free Workers stay isolated from user credentials.
 */
import { sanitizeSiteSlug, sanitizeWorkersUrl } from '../core/clients.ts';

export interface PreviewUrlRequest {
  siteName?: unknown;
  accountSubdomain?: unknown;
  workersUrl?: unknown;
  branch?: unknown;
  prNumber?: unknown;
}

export interface PreviewUrlResult {
  readonly siteName: string;
  readonly previewAlias: string;
  readonly previewUrl: string;
  readonly workersCommand: string;
  readonly verificationChecklist: readonly string[];
}

function cleanAliasPart(raw: unknown): string {
  return String(raw ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
}

export function buildWorkersPreviewUrl(input: PreviewUrlRequest = {}): PreviewUrlResult {
  const siteName = sanitizeSiteSlug(typeof input.siteName === 'string' ? input.siteName : '', 'my-startup-site');
  const baseOrigin = sanitizeWorkersUrl(input.workersUrl, siteName);
  const parsedBase = new URL(baseOrigin);
  const host = parsedBase.hostname;

  const prNum = Number(input.prNumber);
  const branchSlug = cleanAliasPart(input.branch);
  const previewAlias =
    Number.isInteger(prNum) && prNum > 0
      ? `pr-${prNum}`
      : branchSlug || 'preview';

  const accountSub = cleanAliasPart(input.accountSubdomain);
  const subLabel = `${previewAlias}-${siteName}`.slice(0, 63).replace(/-+$/, '') || 'preview';
  let previewHost: string;
  if (host.endsWith('.workers.dev')) {
    const labels = host.split('.');
    if (labels.length >= 4) {
      // <script>.<subdomain>.workers.dev -> <alias>-<script>.<subdomain>.workers.dev
      previewHost = `${subLabel}.${labels.slice(1).join('.')}`;
    } else if (accountSub) {
      previewHost = `${subLabel}.${accountSub}.workers.dev`;
    } else {
      previewHost = `${subLabel}.workers.dev`;
    }
  } else {
    previewHost = `${subLabel}.${accountSub ? `${accountSub}.` : ''}workers.dev`;
  }

  const previewUrl = `https://${previewHost}/`;

  return {
    siteName,
    previewAlias,
    previewUrl,
    workersCommand: `npx wrangler versions upload --preview-alias ${previewAlias}`,
    verificationChecklist: [
      'Confirm HTTP 200 and strict CSP header (no unsafe-inline)',
      'Verify #001970 Brand Light contrast and Pause motion button',
      'Check /llms.txt, /mcp health, and CLS <= 0.1 before merging PR',
    ],
  };
}
