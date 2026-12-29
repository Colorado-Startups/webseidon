import {
  evaluateHarbor,
  exportHarborSnapshot,
} from '../public/quests.js';
import {
  beginProviderAuth,
  cancelProviderAuth,
  classifyProviderAuthError,
  completeProviderAuth,
  createProviderOnboardingIpc,
  denyProviderAuth,
  expireProviderAuth,
  failProviderAuth,
  mountOnboardingUi,
  revokeProviderAuth,
  type OnboardingUiController,
  type ProviderId,
} from '../public/onboarding.js';

export const DEFAULT_STUDIO_URL = 'https://webseidon-game.coloradostartups.workers.dev';

export interface TauriCore {
  invoke<T = unknown>(cmd: string, args?: Record<string, unknown>): Promise<T>;
}

export interface DesktopState {
  [key: string]: unknown;
  siteClass: string;
  siteName: string;
  workersUrl: string;
  client: string;
  expressMode: boolean;
  completedNodes: string[];
  nodeEvidence?: Record<string, { verifiedAtIso: string; source: string; target?: string }>;
  clearedBosses: string[];
  completedAdventureSteps: string[];
  telemetry?: Record<string, unknown>;
  githubMode?: string;
  githubOwner?: string;
}

interface CfAccount { id: string; name: string }
interface OrgEntry { login: string }
interface AuditFetchResult { status: number; hasCspHeaders: boolean; bodyBytes: number; bodyPrefix: string }
interface AuthSessionStatus { cloudflareConnected: boolean; githubConnected: boolean }

function formatErr(err: unknown): string {
  if (err && typeof err === 'object') {
    const rec = err as { detail?: unknown; message?: unknown; kind?: unknown };
    return String(rec.detail ?? rec.message ?? rec.kind ?? JSON.stringify(err));
  }
  return String(err);
}

export function normalizeAttachUrl(raw: string): string {
  const parsed = new URL(raw.trim());
  if (parsed.protocol !== 'https:') throw new Error('Only https:// URLs are supported');
  if (parsed.pathname && parsed.pathname !== '/') {
    throw new Error('Attach a root origin URL without a subpath (e.g. https://your-site.workers.dev)');
  }
  if (parsed.search || parsed.hash) {
    throw new Error('Attach a root origin URL without query strings or fragments');
  }
  return parsed.origin;
}

export interface DesktopBridgeHandle {
  persist(): Promise<void>;
  saveFile(name: string, bytes: Uint8Array): Promise<string | null>;
}

export async function initDesktopBridge(opts: {
  tauri: TauriCore;
  state: DesktopState;
  refresh: () => void;
  onboarding?: OnboardingUiController | null;
}): Promise<DesktopBridgeHandle> {
  const { tauri, state, refresh } = opts;
  const onboarding = opts.onboarding ?? mountOnboardingUi({ initialClient: state.client });
  const kitIpc = createProviderOnboardingIpc({
    invoke: (cmd, args) => tauri.invoke(cmd, args),
  });
  let cfConnected = false;
  let cfRunGen = 0;
  let ghConnected = false;
  let ghPollGen = 0;
  let attachedOrLiveUrl: string | null = null;

  const applyAuthError = (provider: ProviderId, err: unknown): string => {
    const classified = classifyProviderAuthError(provider, err);
    if (classified.outcome === 'expired') {
      if (provider === 'cloudflare') cfConnected = false;
      else ghConnected = false;
    }
    onboarding?.applyTransition((cur) => {
      if (classified.outcome === 'denied') return denyProviderAuth(cur, provider, classified.message);
      if (classified.outcome === 'cancelled') return cancelProviderAuth(cur, provider, classified.message);
      if (classified.outcome === 'expired') return expireProviderAuth(cur, provider, classified.message);
      return failProviderAuth(cur, provider, classified.message);
    });
    return classified.message;
  };

  const doc = globalThis.document;
  const setStatus = (msg: string) => {
    const out = doc.getElementById('desktopStatus');
    if (out) out.textContent = msg;
  };

  const panel = doc.querySelector('.quest-panel');
  if (panel && !doc.getElementById('desktopDock')) {
    const dock = doc.createElement('section');
    dock.id = 'desktopDock';
    dock.className = 'wing-card';
    dock.setAttribute('aria-label', 'Desktop Account and Deploy Controls');

    const title = doc.createElement('h3');
    title.textContent = 'Desktop Edge, GitHub & Live Audits';
    const row1 = doc.createElement('div');
    row1.className = 'selectors';

    const nameLbl = doc.createElement('label');
    nameLbl.className = 'client-row';
    nameLbl.textContent = 'Site Slug';
    const nameIn = doc.createElement('input');
    nameIn.id = 'siteNameInput';
    nameIn.type = 'text';
    nameIn.value = state.siteName;
    nameLbl.appendChild(nameIn);

    const attachLbl = doc.createElement('label');
    attachLbl.className = 'client-row';
    attachLbl.textContent = 'Attach Existing Worker (HTTPS)';
    const attachIn = doc.createElement('input');
    attachIn.id = 'attachUrlInput';
    attachIn.type = 'url';
    attachIn.placeholder = 'https://your-site.workers.dev';
    attachLbl.appendChild(attachIn);
    row1.append(nameLbl, attachLbl);

    const actions = doc.createElement('div');
    actions.className = 'controls';
    const mkBtn = (id: string, text: string, primary = false) => {
      const b = doc.createElement('button');
      b.type = 'button';
      b.id = id;
      b.className = `btn${primary ? ' active' : ''}`;
      b.textContent = text;
      return b;
    };
    const attachBtn = mkBtn('attachUrlBtn', 'Attach Worker URL');
    const cfBtn = mkBtn('connectCfBtn', 'Connect Cloudflare ($0 PKCE)', true);
    const publishBtn = mkBtn('publishBtn', 'Approve & Publish Live', true);
    const ghBtn = mkBtn('connectGhBtn', 'Connect GitHub Device Flow');
    const repoBtn = mkBtn('createRepoBtn', 'Create & Seed GitHub Repo');
    const auditBtn = mkBtn('auditLiveBtn', 'Run Live HTTPS Audit');
    repoBtn.disabled = true;

    const acctLbl = doc.createElement('label');
    acctLbl.id = 'accountLabel';
    acctLbl.hidden = true;
    acctLbl.className = 'client-row';
    acctLbl.textContent = 'Cloudflare Account';
    const acctSel = doc.createElement('select');
    acctSel.id = 'accountSelect';
    acctLbl.appendChild(acctSel);

    const orgLbl = doc.createElement('label');
    orgLbl.id = 'orgLabel';
    orgLbl.hidden = true;
    orgLbl.className = 'client-row';
    orgLbl.textContent = 'GitHub Owner';
    const orgSel = doc.createElement('select');
    orgSel.id = 'orgSelect';
    orgLbl.appendChild(orgSel);

    const ovLbl = doc.createElement('label');
    ovLbl.className = 'pill';
    const ovCheck = doc.createElement('input');
    ovCheck.id = 'overwriteCheck';
    ovCheck.type = 'checkbox';
    ovLbl.append(ovCheck, doc.createTextNode(' Allow Worker overwrite'));

    const status = doc.createElement('p');
    status.id = 'desktopStatus';
    status.className = 'mono muted';
    status.textContent = `Desktop ready: ${state.workersUrl}/mcp`;

    actions.append(attachBtn, cfBtn, publishBtn, ghBtn, repoBtn, auditBtn, ovLbl);
    dock.append(title, row1, acctLbl, orgLbl, actions, status);
    const blueprint = panel.querySelector('.blueprint');
    if (blueprint) panel.insertBefore(dock, blueprint);
    else panel.appendChild(dock);
  }

  const persist = async (): Promise<void> => {
    const workersUrl = attachedOrLiveUrl ?? state.workersUrl ?? DEFAULT_STUDIO_URL;
    const ev = evaluateHarbor({ ...state, workersUrl });
    const snap = exportHarborSnapshot({ ...state, workersUrl });
    const cleanEvidence = (ev.state.nodeEvidence && typeof ev.state.nodeEvidence === 'object'
      ? ev.state.nodeEvidence
      : {}) as Record<string, unknown>;
    const payload = {
      ...snap,
      client: state.client,
      ...(Object.keys(cleanEvidence).length > 0 ? { nodeEvidence: cleanEvidence } : {}),
    };
    try {
      await kitIpc.stateSave(JSON.stringify(payload, null, 2));
    } catch (e) {
      setStatus(`Could not save Harbor progress: ${formatErr(e)}`);
    }
  };

  try {
    const raw = await kitIpc.stateLoad();
    if (raw) {
      const saved = JSON.parse(raw) as Record<string, unknown>;
      if (typeof saved.siteName === 'string' && saved.siteName) state.siteName = saved.siteName;
      if (typeof saved.siteClass === 'string' && saved.siteClass) state.siteClass = saved.siteClass;
      if (typeof saved.client === 'string' && saved.client) state.client = saved.client;
      if (typeof saved.expressMode === 'boolean') state.expressMode = saved.expressMode;
      if (Array.isArray(saved.completedNodes)) state.completedNodes = saved.completedNodes.map(String);
      if (saved.nodeEvidence && typeof saved.nodeEvidence === 'object' && !Array.isArray(saved.nodeEvidence)) {
        state.nodeEvidence = saved.nodeEvidence as DesktopState['nodeEvidence'];
      }
      if (Array.isArray(saved.clearedBosses)) state.clearedBosses = saved.clearedBosses.map(String);
      if (Array.isArray(saved.completedAdventureSteps)) state.completedAdventureSteps = saved.completedAdventureSteps.map(String);
      if (saved.telemetry && typeof saved.telemetry === 'object' && !Array.isArray(saved.telemetry)) {
        state.telemetry = saved.telemetry as Record<string, unknown>;
      }
      if (typeof saved.githubOwner === 'string') state.githubOwner = saved.githubOwner;
      if (typeof saved.githubMode === 'string') state.githubMode = saved.githubMode;
      if (typeof saved.workersUrl === 'string' && saved.workersUrl.startsWith('https://') && saved.workersUrl !== DEFAULT_STUDIO_URL) {
        state.workersUrl = saved.workersUrl;
        attachedOrLiveUrl = saved.workersUrl;
        const attachEl = doc.getElementById('attachUrlInput') as HTMLInputElement | null;
        if (attachEl) attachEl.value = saved.workersUrl;
      }
      const nameEl = doc.getElementById('siteNameInput') as HTMLInputElement | null;
      if (nameEl) nameEl.value = state.siteName;
      const clsEl = doc.getElementById('classSelect') as HTMLSelectElement | null;
      if (clsEl) clsEl.value = state.siteClass;
      const cliEl = doc.getElementById('clientSelect') as HTMLSelectElement | null;
      if (cliEl) cliEl.value = state.client;
      refresh();
    }
  } catch (e) {
    setStatus(`Saved Harbor state could not be restored (${formatErr(e)}).`);
  }

  try {
    const authStatus = await tauri.invoke<AuthSessionStatus>('auth_session_status');
    if (authStatus?.cloudflareConnected) {
      cfConnected = true;
      onboarding?.applyTransition((cur) => completeProviderAuth(cur, 'cloudflare', 'Restored from OS keychain'));
    }
    if (authStatus?.githubConnected) {
      ghConnected = true;
      const repoEl = doc.getElementById('createRepoBtn') as HTMLButtonElement | null;
      if (repoEl) repoEl.disabled = false;
      onboarding?.applyTransition((cur) => completeProviderAuth(cur, 'github', 'Restored from OS keychain'));
    }
  } catch {
    // Older runtime without auth_session_status stays disconnected until user authorizes.
  }

  const nameIn = doc.getElementById('siteNameInput') as HTMLInputElement | null;
  if (nameIn) {
    nameIn.oninput = () => {
      state.siteName = nameIn.value;
      refresh();
    };
  }

  const attachBtn = doc.getElementById('attachUrlBtn') as HTMLButtonElement | null;
  if (attachBtn) {
    attachBtn.onclick = async () => {
      const input = doc.getElementById('attachUrlInput') as HTMLInputElement | null;
      if (!input) return;
      try {
        const cleanUrl = normalizeAttachUrl(input.value);
        if (attachedOrLiveUrl !== cleanUrl) state.telemetry = {};
        if (state.nodeEvidence?.['node-live'] && state.nodeEvidence['node-live'].target !== cleanUrl) {
          delete state.nodeEvidence['node-live'];
          state.completedNodes = state.completedNodes.filter((id) => id !== 'node-live');
        }
        attachedOrLiveUrl = cleanUrl;
        state.workersUrl = cleanUrl;
        refresh();
        await persist();
        setStatus(`Attached Worker ${cleanUrl} and upgraded /mcp snippets.`);
      } catch (e) {
        setStatus(formatErr(e));
      }
    };
  }

  const connectCloudflare = async (): Promise<void> => {
    const runGen = ++cfRunGen;
    onboarding?.applyTransition((cur) => beginProviderAuth(cur, 'cloudflare'));
    try {
      await kitIpc.cfConnect();
      if (runGen !== cfRunGen) return;
      const accts = await kitIpc.cfAccounts() as unknown as CfAccount[];
      if (runGen !== cfRunGen) return;
      cfConnected = true;
      state.nodeEvidence = {
        ...(state.nodeEvidence ?? {}),
        'node-cloudflare': { source: 'cloudflare-oauth', verifiedAtIso: new Date().toISOString() },
      };
      state.completedNodes = [...new Set([...state.completedNodes, 'node-cloudflare'])];
      const sel = doc.getElementById('accountSelect') as HTMLSelectElement | null;
      const lbl = doc.getElementById('accountLabel');
      if (sel && lbl && accts.length) {
        sel.replaceChildren(...accts.map((a) => new Option(a.name, a.id)));
        lbl.hidden = false;
      }
      onboarding?.applyTransition((cur) => completeProviderAuth(cur, 'cloudflare', `${accts.length} account(s)`));
      refresh();
      await persist();
      if (runGen !== cfRunGen) return;
      setStatus(`Cloudflare PKCE connected (${accts.length} account(s)).`);
    } catch (e) {
      if (runGen !== cfRunGen) return;
      setStatus(applyAuthError('cloudflare', e));
    }
  };

  const cancelCloudflare = async (): Promise<void> => {
    cfRunGen += 1;
    try {
      await kitIpc.cfDisconnect();
    } catch {
      // Best-effort disconnect; still surface clean cancelled state.
    }
    cfConnected = false;
    const lbl = doc.getElementById('accountLabel');
    if (lbl) lbl.hidden = true;
    onboarding?.applyTransition((cur) => cancelProviderAuth(cur, 'cloudflare'));
    setStatus('Cloudflare sign-in cancelled. No credentials were stored.');
  };

  const disconnectCloudflare = async (): Promise<void> => {
    cfRunGen += 1;
    try {
      await kitIpc.cfDisconnect();
    } catch (e) {
      cfConnected = false;
      const lbl = doc.getElementById('accountLabel');
      if (lbl) lbl.hidden = true;
      onboarding?.applyTransition((cur) => revokeProviderAuth(cur, 'cloudflare', `Cloudflare disconnected (${formatErr(e)}).`));
      setStatus(`Cloudflare disconnected (${formatErr(e)}).`);
      return;
    }
    cfConnected = false;
    const lbl = doc.getElementById('accountLabel');
    if (lbl) lbl.hidden = true;
    onboarding?.applyTransition((cur) => revokeProviderAuth(cur, 'cloudflare'));
    setStatus('Cloudflare disconnected and native credentials cleared from OS keychain.');
  };

  const cfBtn = doc.getElementById('connectCfBtn') as HTMLButtonElement | null;
  if (cfBtn) cfBtn.onclick = () => { void connectCloudflare(); };

  const publishBtn = doc.getElementById('publishBtn') as HTMLButtonElement | null;
  if (publishBtn) {
    publishBtn.onclick = async () => {
      if (!cfConnected) return setStatus('Connect Cloudflare ($0 PKCE) first.');
      try {
        const snap = exportHarborSnapshot(state);
        const accts = await kitIpc.cfAccounts() as unknown as CfAccount[];
        if (!accts.length) return setStatus('No Cloudflare account accessible.');
        const sel = doc.getElementById('accountSelect') as HTMLSelectElement | null;
        const chosen = accts.find((a) => a.id === sel?.value) ?? accts[0];
        const allowOverwrite = Boolean((doc.getElementById('overwriteCheck') as HTMLInputElement | null)?.checked);
        const url = await tauri.invoke<string>('cf_deploy_site', {
          accountId: chosen.id,
          scriptName: String(snap.siteName),
          summaryJson: JSON.stringify({ account: chosen.name, script: snap.siteName, edge: '$0 Free Workers + Assets' }, null, 2),
          allowOverwrite,
        });
        state.telemetry = {};
        attachedOrLiveUrl = url;
        state.workersUrl = url;
        state.nodeEvidence = {
          ...(state.nodeEvidence ?? {}),
          'node-live': { source: 'live-publish', verifiedAtIso: new Date().toISOString(), target: url },
        };
        state.completedNodes = [...new Set([...state.completedNodes, 'node-live'])];
        const attachIn = doc.getElementById('attachUrlInput') as HTMLInputElement | null;
        if (attachIn) attachIn.value = url;
        refresh();
        await persist();
        setStatus(`Live at ${url}. /mcp snippets updated and saved.`);
      } catch (e) {
        const classified = classifyProviderAuthError('cloudflare', e);
        if (classified.outcome === 'expired') {
          setStatus(applyAuthError('cloudflare', e));
          return;
        }
        setStatus(formatErr(e));
      }
    };
  }

  const connectGithub = async (): Promise<void> => {
    const runGen = ++ghPollGen;
    try {
      const start = await kitIpc.ghDeviceStart() as unknown as {
        userCode: string;
        verificationUri: string;
        expiresIn?: number;
        interval?: number;
      };
      if (runGen !== ghPollGen) return;
      onboarding?.applyTransition((cur) =>
        beginProviderAuth(cur, 'github', {
          verificationUri: start.verificationUri,
          userCode: start.userCode,
        }),
      );
      setStatus(`Open ${start.verificationUri} and enter ${start.userCode}. Waiting for authorization...`);
      const deadline = Date.now() + Math.min(start.expiresIn || 600, 600) * 1000;
      let waitMs = Math.max(start.interval || 5, 5) * 1000;
      while (Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, waitMs));
        if (runGen !== ghPollGen) return;
        const poll = await kitIpc.ghDevicePoll() as { status: string; interval?: number };
        if (runGen !== ghPollGen) return;
        if (poll?.status === 'authorized') {
          ghConnected = true;
          state.nodeEvidence = {
            ...(state.nodeEvidence ?? {}),
            'node-github': { source: 'github-oauth', verifiedAtIso: new Date().toISOString() },
          };
          state.completedNodes = [...new Set([...state.completedNodes, 'node-github'])];
          const repoEl = doc.getElementById('createRepoBtn') as HTMLButtonElement | null;
          if (repoEl) repoEl.disabled = false;
          let orgs: OrgEntry[] = [];
          let orgErr: string | null = null;
          try {
            orgs = await kitIpc.ghOrgs() as unknown as OrgEntry[];
          } catch (e) {
            const classified = classifyProviderAuthError('github', e);
            if (classified.outcome === 'expired') {
              setStatus(applyAuthError('github', e));
              if (repoEl) repoEl.disabled = true;
              return;
            }
            orgErr = formatErr(e);
          }
          if (runGen !== ghPollGen) return;
          const orgSel = doc.getElementById('orgSelect') as HTMLSelectElement | null;
          const orgLbl = doc.getElementById('orgLabel');
          if (orgSel && orgLbl) {
            const saved = state.githubOwner || '';
            const hasSaved = Boolean(saved && orgs.some((o) => o.login === saved));
            orgSel.replaceChildren(
              ...(saved && !hasSaved ? [new Option(`Unavailable saved org: ${saved} (choose owner)`, '__unavailable__')] : []),
              new Option('Personal Account', ''),
              ...orgs.map((o) => new Option(`Org / Enterprise: ${o.login}`, o.login)),
            );
            orgSel.value = hasSaved ? saved : (saved ? '__unavailable__' : '');
            orgSel.onchange = () => {
              if (orgSel.value === '__unavailable__') return;
              state.githubOwner = orgSel.value;
              state.githubMode = orgSel.value ? 'organization' : 'personal';
              refresh();
            };
            orgLbl.hidden = false;
          }
          onboarding?.applyTransition((cur) => completeProviderAuth(cur, 'github', `${orgs.length} org(s)`));
          refresh();
          await persist();
          setStatus(orgErr ? `GitHub connected, org lookup failed (${orgErr}).` : `GitHub connected (${orgs.length} orgs).`);
          return;
        }
        if (poll?.interval) waitMs = Math.max(poll.interval, 5) * 1000;
      }
      if (runGen === ghPollGen) {
        onboarding?.applyTransition((cur) => expireProviderAuth(cur, 'github'));
        setStatus('GitHub Device Flow timed out before approval.');
      }
    } catch (e) {
      if (runGen !== ghPollGen) return;
      setStatus(applyAuthError('github', e));
    }
  };

  const cancelGithub = async (): Promise<void> => {
    ghPollGen += 1;
    try {
      await kitIpc.ghDisconnect();
    } catch {
      // Best-effort native cancel; still surface clean cancelled state.
    }
    ghConnected = false;
    const repoEl = doc.getElementById('createRepoBtn') as HTMLButtonElement | null;
    if (repoEl) repoEl.disabled = true;
    const orgLbl = doc.getElementById('orgLabel');
    if (orgLbl) orgLbl.hidden = true;
    onboarding?.applyTransition((cur) => cancelProviderAuth(cur, 'github'));
    setStatus('GitHub sign-in cancelled. No credentials were stored.');
  };

  const disconnectGithub = async (): Promise<void> => {
    ghPollGen += 1;
    try {
      await kitIpc.ghDisconnect();
    } catch (e) {
      ghConnected = false;
      const repoEl = doc.getElementById('createRepoBtn') as HTMLButtonElement | null;
      if (repoEl) repoEl.disabled = true;
      const orgLbl = doc.getElementById('orgLabel');
      if (orgLbl) orgLbl.hidden = true;
      onboarding?.applyTransition((cur) => revokeProviderAuth(cur, 'github', `GitHub disconnected (${formatErr(e)}).`));
      setStatus(`GitHub disconnected (${formatErr(e)}).`);
      return;
    }
    ghConnected = false;
    const repoEl = doc.getElementById('createRepoBtn') as HTMLButtonElement | null;
    if (repoEl) repoEl.disabled = true;
    const orgLbl = doc.getElementById('orgLabel');
    if (orgLbl) orgLbl.hidden = true;
    onboarding?.applyTransition((cur) => revokeProviderAuth(cur, 'github'));
    setStatus('GitHub disconnected and native credentials cleared from OS keychain.');
  };

  const ghBtn = doc.getElementById('connectGhBtn') as HTMLButtonElement | null;
  if (ghBtn) ghBtn.onclick = () => { void connectGithub(); };

  onboarding?.bindDesktopHandlers({
    connectGithub,
    cancelGithub,
    disconnectGithub,
    connectCloudflare,
    cancelCloudflare,
    disconnectCloudflare,
  });

  const repoBtn = doc.getElementById('createRepoBtn') as HTMLButtonElement | null;
  if (repoBtn) {
    repoBtn.onclick = async () => {
      if (!ghConnected) return setStatus('Connect GitHub first.');
      const orgSel = doc.getElementById('orgSelect') as HTMLSelectElement | null;
      if (orgSel?.value === '__unavailable__') {
        return setStatus('Saved org unavailable. Select Personal Account or an available org first.');
      }
      try {
        const baseUrl = attachedOrLiveUrl ?? state.workersUrl ?? DEFAULT_STUDIO_URL;
        const snap = exportHarborSnapshot({ ...state, workersUrl: baseUrl });
        const ownerOrg = orgSel && orgSel.value ? orgSel.value : null;
        state.githubOwner = ownerOrg ?? '';
        state.githubMode = ownerOrg ? 'organization' : 'personal';
        const repoUrl = await tauri.invoke<string>('gh_create_and_seed_repo', {
          repoName: snap.siteName,
          privateRepo: false,
          siteClass: snap.siteClass,
          workersUrl: baseUrl,
          ownerOrg,
        });
        await persist();
        setStatus(`Seeded repo (${attachedOrLiveUrl ? 'live Worker' : 'Studio URL'}) at ${repoUrl}`);
      } catch (e) {
        const classified = classifyProviderAuthError('github', e);
        if (classified.outcome === 'expired') {
          setStatus(applyAuthError('github', e));
          repoBtn.disabled = true;
          return;
        }
        setStatus(formatErr(e));
      }
    };
  }

  const auditBtn = doc.getElementById('auditLiveBtn') as HTMLButtonElement | null;
  if (auditBtn) {
    auditBtn.onclick = async () => {
      try {
        const target = attachedOrLiveUrl ?? state.workersUrl;
        const origin = new URL(target).origin;
        const res = await kitIpc.fetchPublicHttps(target) as unknown as AuditFetchResult;
        if (res.status < 200 || res.status >= 300) {
          setStatus(`Live audit failed on ${target} (HTTP ${res.status}); telemetry unchanged.`);
          return;
        }
        let hasLlmsTxt = false;
        try {
          const llms = await kitIpc.fetchPublicHttps(`${origin}/llms.txt`) as unknown as AuditFetchResult;
          const lower = llms.bodyPrefix.trimStart().toLowerCase();
          hasLlmsTxt = llms.status >= 200 && llms.status < 300 && Boolean(lower) && !lower.startsWith('<!doctype') && !lower.startsWith('<html');
        } catch {
          hasLlmsTxt = false;
        }
        state.telemetry = {
          ...(state.telemetry ?? {}),
          hasCspHeaders: res.hasCspHeaders,
          hasLlmsTxt,
          measuredAtIso: new Date().toISOString(),
        };
        refresh();
        await persist();
        setStatus(`Audit HTTP ${res.status} (CSP=${res.hasCspHeaders ? 'present' : 'missing'}, llms.txt=${hasLlmsTxt ? 'live' : 'missing'})`);
      } catch (e) {
        setStatus(formatErr(e));
      }
    };
  }

  return {
    persist,
    saveFile: async (name: string, bytes: Uint8Array) => {
      try {
        const path = await kitIpc.saveDownload(name, bytes);
        setStatus(`Saved ${name} to ${path}`);
        return path;
      } catch (e) {
        setStatus(formatErr(e));
        return null;
      }
    },
  };
}
