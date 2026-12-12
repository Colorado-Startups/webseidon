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
  if (typeof raw !== 'string') return '';
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!cleaned) return '';
  return /^[a-z]/.test(cleaned) ? cleaned : `b-${cleaned}`;
}

export function buildWorkersPreviewUrl(input: PreviewUrlRequest = {}): PreviewUrlResult {
  const explicitWorkersUrl = typeof input.workersUrl === 'string' && input.workersUrl.trim() !== ''
    ? sanitizeWorkersUrl(input.workersUrl, 'placeholder')
    : '';

  let workerName = '';
  let accountSub = '';

  if (explicitWorkersUrl && !explicitWorkersUrl.startsWith('https://placeholder.')) {
    const parsedHost = new URL(explicitWorkersUrl).hostname.toLowerCase();
    const labels = parsedHost.split('.');
    if (parsedHost.endsWith('.workers.dev') && labels.length === 4 && /^[a-z0-9-]+$/.test(labels[1])) {
      workerName = sanitizeSiteSlug(labels[0], '');
      accountSub = labels[1];
    }
  }

  if (!workerName && typeof input.siteName === 'string' && input.siteName.trim() !== '') {
    workerName = sanitizeSiteSlug(input.siteName, '');
  }
  if (!accountSub && typeof input.accountSubdomain === 'string' && input.accountSubdomain.trim() !== '') {
    accountSub = input.accountSubdomain
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  if (!workerName || !accountSub) {
    throw new Error('Provide either a valid https://<worker>.<subdomain>.workers.dev URL or both siteName and accountSubdomain.');
  }

  const maxAliasLen = 63 - 1 - workerName.length;
  if (maxAliasLen < 1) {
    throw new Error(`Worker name "${workerName}" leaves no space for a preview alias within Cloudflare's 63-character label limit.`);
  }

  const hasPrInput =
    typeof input.prNumber === 'number' ||
    (typeof input.prNumber === 'string' && input.prNumber.trim() !== '');
  const prNum = hasPrInput ? Number(input.prNumber) : NaN;
  const branchSlug = cleanAliasPart(input.branch);
  const rawAlias =
    Number.isSafeInteger(prNum) && prNum > 0 && prNum <= 999_999_999
      ? `pr-${prNum}`
      : branchSlug || 'preview';

  const previewAlias = rawAlias.slice(0, maxAliasLen).replace(/-+$/, '');
  if (!previewAlias || !/^[a-z]/.test(previewAlias)) {
    throw new Error(`Preview alias "${rawAlias}" could not fit within ${maxAliasLen} characters with a leading lowercase letter.`);
  }

  const previewUrl = `https://${previewAlias}-${workerName}.${accountSub}.workers.dev/`;

  return {
    siteName: workerName,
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
