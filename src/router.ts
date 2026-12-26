import { loadState } from './state';
import type { CaseId } from './types';

export type Route =
  | { name: 'intake' }
  | { name: 'board' }
  | { name: 'case'; id: CaseId }
  | { name: 'mission'; id: CaseId }
  | { name: 'verdict'; id: CaseId | 'quick' }
  | { name: 'quick-lab' }
  | { name: 'certificate' };

export type ViewRenderer = (container: HTMLElement, route: Route) => (() => void) | void;

function parseCaseId(raw: string | undefined): CaseId | null {
  if (!raw) return null;
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 1 || num > 12) return null;
  return num as CaseId;
}

export function getDefaultRoute(): Route {
  const state = loadState();
  return state.intakeDone ? { name: 'board' } : { name: 'intake' };
}

export function parseHash(hash: string): Route {
  const cleaned = hash.replace(/^#\/?/, '').replace(/\/+$/, '');
  if (!cleaned) return getDefaultRoute();

  const parts = cleaned.split('/');
  const head = parts[0];

  switch (head) {
    case 'intake':
      return { name: 'intake' };
    case 'board':
      return { name: 'board' };
    case 'quick-lab':
      return { name: 'quick-lab' };
    case 'certificate':
      return { name: 'certificate' };
    case 'case': {
      const id = parseCaseId(parts[1]);
      return id ? { name: 'case', id } : { name: 'board' };
    }
    case 'mission': {
      const id = parseCaseId(parts[1]);
      return id ? { name: 'mission', id } : { name: 'board' };
    }
    case 'verdict': {
      if (parts[1] === 'quick') return { name: 'verdict', id: 'quick' };
      const id = parseCaseId(parts[1]);
      return id ? { name: 'verdict', id } : { name: 'board' };
    }
    default:
      return getDefaultRoute();
  }
}

export function navigate(path: string): void {
  const normalized = path.startsWith('#') ? path : `#${path.startsWith('/') ? '' : '/'}${path}`;
  if (window.location.hash === normalized) {
    // Force hashchange handling if user re-taps same route.
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    return;
  }
  window.location.hash = normalized;
}

export function startRouter(
  outlet: HTMLElement,
  render: ViewRenderer,
  onRouteChange?: (route: Route) => void,
): () => void {
  let activeCleanup: (() => void) | null = null;

  const sync = (): void => {
    if (activeCleanup) {
      try {
        activeCleanup();
      } catch {
        // Never allow view teardown errors to block navigation.
      }
      activeCleanup = null;
    }

    const route = parseHash(window.location.hash);
    if (!window.location.hash || window.location.hash === '#' || window.location.hash === '#/') {
      const target = route.name === 'intake' ? '#/intake' : '#/board';
      window.history.replaceState(null, '', target);
    }

    outlet.innerHTML = '';
    outlet.className = 'view-root view-enter';
    onRouteChange?.(route);

    const cleanup = render(outlet, route);
    activeCleanup = typeof cleanup === 'function' ? cleanup : null;
    window.scrollTo(0, 0);
  };

  window.addEventListener('hashchange', sync);
  sync();

  return () => {
    window.removeEventListener('hashchange', sync);
    if (activeCleanup) {
      try {
        activeCleanup();
      } catch {
        // Ignore cleanup failure on shutdown.
      }
      activeCleanup = null;
    }
  };
}
