/**
 * Structured Lighthouse / PageSpeed + Cloudflare Web Analytics ingestion for Boss Audit 4 (#4).
 * Pure CPU-bound normalizer (< 2 ms) with zero outbound network calls (no SSRF risk).
 */
import type { TelemetryReport } from '../core/harbor-model.ts';

export interface IngestedTelemetryResult {
  readonly normalized: TelemetryReport;
  readonly source: 'lighthouse-lhr' | 'structured-summary';
  readonly warnings: readonly string[];
}

function asObject(val: unknown): Record<string, unknown> | null {
  return val !== null && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function finiteInRange(raw: unknown, min: number, max: number): number | undefined {
  if (typeof raw !== 'number' && (typeof raw !== 'string' || raw.trim() === '')) return undefined;
  const n = Number(raw);
  return Number.isFinite(n) && n >= min && n <= max ? n : undefined;
}

export function ingestBossTelemetryPayload(raw: unknown): IngestedTelemetryResult {
  const input = asObject(raw);
  if (!input) {
    throw new Error('Telemetry payload must be a JSON object');
  }

  const warnings: string[] = [];
  const lhr = asObject(input.lighthouseResult) ?? asObject(input.lhr) ?? (asObject(input.categories) ? input : null);
  const categories = lhr ? asObject(lhr.categories) : null;
  const audits = lhr ? asObject(lhr.audits) : null;

  if (lhr && categories) {
    const perfCat = asObject(categories.performance);
    const rawScore = finiteInRange(perfCat?.score, 0, 1);
    const lighthouseScore = rawScore !== undefined ? Math.round(rawScore * 100) : finiteInRange(input.lighthouseScore, 0, 100);

    const clsAudit = audits ? asObject(audits['cumulative-layout-shift']) : null;
    const cls = finiteInRange(clsAudit?.numericValue, 0, 10) ?? finiteInRange(input.cls, 0, 10);

    const bootAudit = audits ? asObject(audits['total-byte-weight']) : null;
    const jsBytes = finiteInRange(input.initialJsGzipBytes, 0, 5_000_000) ?? finiteInRange(bootAudit?.numericValue, 0, 5_000_000);

    if (lighthouseScore === undefined) warnings.push('Missing categories.performance.score in Lighthouse LHR');

    return {
      source: 'lighthouse-lhr',
      warnings,
      normalized: {
        ...(lighthouseScore !== undefined ? { lighthouseScore } : {}),
        ...(cls !== undefined ? { cls } : {}),
        ...(jsBytes !== undefined ? { initialJsGzipBytes: jsBytes } : {}),
        ...(finiteInRange(input.pageViewsMonthly, 0, 100_000_000) !== undefined
          ? { pageViewsMonthly: finiteInRange(input.pageViewsMonthly, 0, 100_000_000) }
          : {}),
        ...(typeof input.hasLlmsTxt === 'boolean' ? { hasLlmsTxt: input.hasLlmsTxt } : {}),
        ...(typeof input.hasServerJson === 'boolean' ? { hasServerJson: input.hasServerJson } : {}),
        ...(typeof input.hasCspHeaders === 'boolean' ? { hasCspHeaders: input.hasCspHeaders } : {}),
        ...(typeof input.scopedWorker === 'boolean' ? { scopedWorker: input.scopedWorker } : {}),
        measuredAtIso: typeof input.measuredAtIso === 'string' && input.measuredAtIso ? input.measuredAtIso.slice(0, 64) : new Date().toISOString(),
      },
    };
  }

  const lighthouseScore = finiteInRange(input.lighthouseScore ?? input.performanceScore, 0, 100);
  const cls = finiteInRange(input.cls, 0, 10);
  const initialJsGzipBytes = finiteInRange(input.initialJsGzipBytes, 0, 5_000_000);
  const pageViewsMonthly = finiteInRange(input.pageViewsMonthly ?? input.monthlyPageViews, 0, 100_000_000);

  return {
    source: 'structured-summary',
    warnings,
    normalized: {
      ...(lighthouseScore !== undefined ? { lighthouseScore } : {}),
      ...(cls !== undefined ? { cls } : {}),
      ...(initialJsGzipBytes !== undefined ? { initialJsGzipBytes } : {}),
      ...(pageViewsMonthly !== undefined ? { pageViewsMonthly } : {}),
      ...(typeof input.hasLlmsTxt === 'boolean' ? { hasLlmsTxt: input.hasLlmsTxt } : {}),
      ...(typeof input.hasServerJson === 'boolean' ? { hasServerJson: input.hasServerJson } : {}),
      ...(typeof input.hasCspHeaders === 'boolean' ? { hasCspHeaders: input.hasCspHeaders } : {}),
      ...(typeof input.scopedWorker === 'boolean' ? { scopedWorker: input.scopedWorker } : {}),
      measuredAtIso: typeof input.measuredAtIso === 'string' && input.measuredAtIso ? input.measuredAtIso.slice(0, 64) : new Date().toISOString(),
    },
  };
}
