// Accessible WAI-ARIA tablist controller for the 6-tab /account/ portal.
// Implements roving tabindex, ArrowLeft/ArrowRight wrapping, Home/End,
// Enter/Space activation, and URL hash sync.

export const ACCOUNT_TAB_IDS = [
  'settings',
  'security',
  'ai-apps',
  'quests',
  'profile',
  'privacy',
] as const;

export type AccountTabId = (typeof ACCOUNT_TAB_IDS)[number];
const ACCOUNT_TAB_SET: ReadonlySet<string> = new Set(ACCOUNT_TAB_IDS);

export function sanitizeAccountTab(raw: string | null | undefined): AccountTabId | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/^#/, '');
  return ACCOUNT_TAB_SET.has(cleaned) ? (cleaned as AccountTabId) : null;
}

export function sanitizeReturnPath(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) return null;
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed, 'https://example.invalid');
    if (parsed.origin !== 'https://example.invalid') return null;
    if (!parsed.pathname.startsWith('/') || parsed.pathname.startsWith('//')) return null;
    if (parsed.pathname === '/login/' || parsed.pathname === '/login') return null;
    const normalized = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    if (normalized.startsWith('//') || normalized.includes('\\')) return null;
    return normalized;
  } catch {
    return null;
  }
}

export interface AccountTabsController {
  selectTab(id: string, opts?: { focus?: boolean; updateHash?: boolean }): boolean;
  getSelectedId(): string | null;
  destroy(): void;
}

export function initAccountTabs(
  root: Element,
  options: { onChange?: (id: string, prevId: string | null) => void } = {},
): AccountTabsController | null {
  const tablist = root.querySelector('[role="tablist"]');
  if (!tablist) return null;

  const tabs = Array.from(tablist.querySelectorAll('[role="tab"]')).filter(
    (el): el is HTMLButtonElement => el instanceof HTMLButtonElement,
  );
  const panels = Array.from(root.querySelectorAll('[role="tabpanel"]')).filter(
    (el): el is HTMLElement => el instanceof HTMLElement,
  );
  if (tabs.length === 0) return null;

  const validIds = new Set(tabs.map((t) => t.dataset.tab ?? '').filter(Boolean));
  let selectedId: string | null =
    tabs.find((t) => t.getAttribute('aria-selected') === 'true')?.dataset.tab ??
    tabs[0]?.dataset.tab ??
    null;

  const applySelection = (
    id: string,
    opts: { focus?: boolean; updateHash?: boolean } = {},
  ): boolean => {
    if (!validIds.has(id)) return false;
    const prevId = selectedId;
    selectedId = id;

    let activeTab: HTMLButtonElement | null = null;
    for (const tab of tabs) {
      const isSelected = tab.dataset.tab === id;
      tab.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      tab.setAttribute('tabindex', isSelected ? '0' : '-1');
      if (isSelected) activeTab = tab;
    }

    for (const panel of panels) {
      const isMatch = panel.dataset.panel === id;
      panel.hidden = !isMatch;
      if (isMatch) panel.setAttribute('tabindex', '0');
      else panel.removeAttribute('tabindex');
    }

    if (activeTab && opts.focus) {
      activeTab.focus();
    }

    if (opts.updateHash && typeof window !== 'undefined') {
      try {
        window.history.replaceState(null, '', `#${id}`);
      } catch {
        // Ignore history restrictions.
      }
    }

    if (prevId !== id && options.onChange) {
      options.onChange(id, prevId);
    }
    return true;
  };

  const initialHash =
    typeof window !== 'undefined' ? sanitizeAccountTab(window.location.hash) : null;
  if (initialHash && validIds.has(initialHash)) {
    applySelection(initialHash, { focus: false, updateHash: false });
  } else if (selectedId) {
    applySelection(selectedId, { focus: false, updateHash: false });
  }

  const onTabClick = (event: Event) => {
    const target = event.currentTarget;
    if (!(target instanceof HTMLButtonElement)) return;
    const id = target.dataset.tab;
    if (id) applySelection(id, { focus: false, updateHash: true });
  };

  const onTabKeydown = (event: KeyboardEvent) => {
    const target = event.currentTarget;
    if (!(target instanceof HTMLButtonElement)) return;
    const index = tabs.indexOf(target);
    if (index < 0) return;

    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = tabs.length - 1;
    else if (event.key === 'Enter' || event.key === ' ') {
      const id = target.dataset.tab;
      if (id) {
        event.preventDefault();
        applySelection(id, { focus: false, updateHash: true });
      }
      return;
    }

    if (nextIndex === null) return;
    const nextId = tabs[nextIndex]?.dataset.tab;
    if (!nextId) return;
    event.preventDefault();
    applySelection(nextId, { focus: true, updateHash: true });
  };

  const onHashChange = () => {
    const hashId = sanitizeAccountTab(window.location.hash);
    if (hashId && validIds.has(hashId) && hashId !== selectedId) {
      applySelection(hashId, { focus: false, updateHash: false });
    }
  };

  for (const tab of tabs) {
    tab.addEventListener('click', onTabClick);
    tab.addEventListener('keydown', onTabKeydown);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('hashchange', onHashChange);
  }

  return {
    selectTab: applySelection,
    getSelectedId: () => selectedId,
    destroy: () => {
      for (const tab of tabs) {
        tab.removeEventListener('click', onTabClick);
        tab.removeEventListener('keydown', onTabKeydown);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('hashchange', onHashChange);
      }
    },
  };
}
