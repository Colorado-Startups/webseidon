// Lazy Turnstile loader. Only injects Cloudflare's Turnstile script when a
// non-empty site key is configured, keeping unconfigured starters strictly
// same-origin with zero third-party network requests.

const TURNSTILE_SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

interface TurnstileApi {
  render(
    container: HTMLElement,
    options: { sitekey: string; theme?: 'light'; callback?: (token: string) => void; 'expired-callback'?: () => void },
  ): string;
  reset(widgetId?: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let loaderPromise: Promise<TurnstileApi | null> | null = null;

function loadTurnstileApi(): Promise<TurnstileApi | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (loaderPromise) return loaderPromise;

  loaderPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.addEventListener('load', () => resolve(window.turnstile ?? null));
    script.addEventListener('error', () => resolve(null));
    document.head.appendChild(script);
  });
  return loaderPromise;
}

export interface TurnstileWidgetHandle {
  getToken(): string;
  reset(): void;
}

export function mountTurnstileIfConfigured(container: HTMLElement | null): TurnstileWidgetHandle {
  const siteKey = container?.dataset.turnstileSiteKey?.trim() ?? '';
  if (!container || !siteKey) {
    return { getToken: () => '', reset: () => {} };
  }

  let token = '';
  let widgetId: string | null = null;

  void loadTurnstileApi().then((api) => {
    if (!api) return;
    widgetId = api.render(container, {
      sitekey: siteKey,
      theme: 'light',
      callback: (value) => {
        token = value;
      },
      'expired-callback': () => {
        token = '';
      },
    });
  });

  return {
    getToken: () => {
      if (token) return token;
      const hidden = container.querySelector('input[name="cf-turnstile-response"]');
      return hidden instanceof HTMLInputElement ? hidden.value : '';
    },
    reset: () => {
      token = '';
      if (widgetId && window.turnstile) {
        window.turnstile.reset(widgetId);
      }
    },
  };
}
