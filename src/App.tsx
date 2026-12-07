import { useCallback, useEffect, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LiveDisplay } from './components/LiveDisplay';

const PRIVATE_ADMIN_PATH = (import.meta.env.VITE_ADMIN_PATH || '/coreegin-ops-2026').replace(/\/+$/, '');
const APP_MODE = (import.meta.env.VITE_APP_MODE || 'auto').toLowerCase();

function isAdminHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower.startsWith('admin.') ||
    lower.startsWith('ops.') ||
    lower.startsWith('desk.') ||
    lower.startsWith('panel.')
  );
}

function shouldRenderAdmin(pathname: string, search: string, hash: string): boolean {
  if (APP_MODE === 'public') return false;

  const params = new URLSearchParams(search);
  const previewLive = params.get('view') === 'live';
  if (previewLive) return false;

  if (APP_MODE === 'admin') return true;

  if (isAdminHostname(window.location.hostname)) {
    return true;
  }

  if (params.get('ops') === 'coreegin2026') {
    return true;
  }

  const normalizedHash = hash.replace(/^#/, '').replace(/\/+$/, '');
  if (normalizedHash === PRIVATE_ADMIN_PATH || normalizedHash === 'ops') {
    return true;
  }

  return pathname === PRIVATE_ADMIN_PATH || pathname.startsWith(`${PRIVATE_ADMIN_PATH}/`);
}

export default function App() {
  const [locationState, setLocationState] = useState(() => ({
    pathname: window.location.pathname,
    search: window.location.search,
    hash: window.location.hash,
  }));

  const navigateTo = useCallback((target: string) => {
    const nextUrl = new URL(target, window.location.origin);
    if (
      window.location.pathname === nextUrl.pathname &&
      window.location.search === nextUrl.search &&
      window.location.hash === nextUrl.hash
    ) {
      return;
    }
    window.history.pushState({}, '', `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`);
    setLocationState({
      pathname: nextUrl.pathname,
      search: nextUrl.search,
      hash: nextUrl.hash,
    });
  }, []);

  useEffect(() => {
    const syncLocation = () =>
      setLocationState({
        pathname: window.location.pathname,
        search: window.location.search,
        hash: window.location.hash,
      });
    window.addEventListener('popstate', syncLocation);
    window.addEventListener('hashchange', syncLocation);
    return () => {
      window.removeEventListener('popstate', syncLocation);
      window.removeEventListener('hashchange', syncLocation);
    };
  }, []);

  const renderAdmin = shouldRenderAdmin(
    locationState.pathname,
    locationState.search,
    locationState.hash
  );

  // Invisible organizer shortcut (Ctrl+Shift+A or Alt+Shift+A) disabled when VITE_APP_MODE=public
  useEffect(() => {
    if (APP_MODE === 'public') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.altKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        if (renderAdmin) {
          navigateTo(
            isAdminHostname(window.location.hostname) || APP_MODE === 'admin'
              ? '/?view=live'
              : '/'
          );
        } else {
          navigateTo(PRIVATE_ADMIN_PATH);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [renderAdmin, navigateTo]);

  return (
    <ErrorBoundary>
      {renderAdmin ? (
        <AdminDashboard
          onNavigateLive={() =>
            navigateTo(
              isAdminHostname(window.location.hostname) || APP_MODE === 'admin'
                ? '/?view=live'
                : '/'
            )
          }
        />
      ) : (
        <LiveDisplay
          onSecretAdminTrigger={
            APP_MODE === 'public' ? undefined : () => navigateTo(PRIVATE_ADMIN_PATH)
          }
        />
      )}
    </ErrorBoundary>
  );
}
