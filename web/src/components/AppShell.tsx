import { useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BookOpen,
  CalendarDays,
  ChartColumn,
  Layers,
  Monitor,
  Moon,
  Plus,
  RefreshCw,
  Settings,
  Sun,
  WifiOff,
} from 'lucide-react';
import { TaskFormSheet } from '../features/tasks/components/TaskFormSheet';
import { flushOutbox, useOutboxSync } from '../lib/outbox';
import { useOutboxStore } from '../store/outboxStore';
import { useUiStore } from '../store/uiStore';
import { Button } from './Button';
import { PwaUpdateBanner } from './PwaUpdateBanner';
import { SyncStatus } from './SyncStatus';
import { Toast } from './Toast';

const NAV_ITEMS = [
  { to: '/today', label: 'Today', icon: Sun },
  { to: '/plan', label: 'Plan', icon: CalendarDays },
  { to: '/stuff', label: 'My Stuff', icon: Layers },
  { to: '/progress', label: 'Progress', icon: ChartColumn },
] as const;

const ROUTE_TITLES: Record<string, string> = {
  '/today': 'Today',
  '/plan': 'Plan',
  '/stuff': 'My Stuff',
  '/progress': 'Progress',
  '/settings': 'Settings',
  '/guide': 'App Guide',
};

export function AppShell() {
  const location = useLocation();
  const isAddSheetOpen = useUiStore((s) => s.isAddSheetOpen);
  const openAddSheet = useUiStore((s) => s.openAddSheet);
  const closeAddSheet = useUiStore((s) => s.closeAddSheet);
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);

  const { isOnline } = useOutboxSync();
  const outboxItems = useOutboxStore((s) => s.items);
  const isFlushing = useOutboxStore((s) => s.isFlushing);
  const failedItems = outboxItems.filter((item) => item.lastError !== null);

  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const logoSrc = isDark
    ? '/brand/logo-for-dark-background.svg'
    : '/brand/logo-for-light-background.svg';

  const currentViewTitle = ROUTE_TITLES[location.pathname] ?? 'FollowThrough';

  const cycleTheme = () => {
    const next = theme === 'system' ? 'light' : theme === 'light' ? 'dark' : 'system';
    setTheme(next);
  };

  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;
  const themeLabel = theme === 'dark' ? 'Dark' : theme === 'light' ? 'Light' : 'System';

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (document.querySelector('[role="dialog"]')) return;

      if (event.key === 'n' || event.key === 'N') {
        event.preventDefault();
        openAddSheet();
        return;
      }

      if (event.key === '/') {
        const searchInput = document.querySelector<HTMLInputElement>(
          'input[type="search"], input[placeholder*="Search" i]',
        );
        if (searchInput) {
          event.preventDefault();
          searchInput.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openAddSheet]);

  return (
    <div className="ft-shell">
      <aside className="ft-sidebar" aria-label="Primary navigation">
        <div className="ft-sidebar__brand">
          <img
            src={logoSrc}
            alt="FollowThrough"
            style={{ height: 28, width: 'auto', alignSelf: 'flex-start' }}
          />
          <p className="ft-sidebar__motto">Plan less, follow through more.</p>
        </div>

        <Button variant="primary" fullWidth onClick={openAddSheet} aria-label="Add" title="New Task (N)">
          <Plus size={18} strokeWidth={2} aria-hidden="true" />
          <span>New Task</span>
          <kbd className="ft-kbd ft-kbd--on-primary" aria-hidden="true">
            N
          </kbd>
        </Button>

        <div className="ft-sidebar__section-label">Workspace</div>
        <nav className="ft-sidebar__nav">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `ft-sidebar__link ${isActive ? 'ft-sidebar__link--active' : ''}`
              }
            >
              <Icon size={18} strokeWidth={2} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="ft-sidebar__footer">
          <NavLink
            to="/guide"
            className={({ isActive }) =>
              `ft-sidebar__link ${isActive ? 'ft-sidebar__link--active' : ''}`
            }
          >
            <BookOpen size={18} strokeWidth={2} aria-hidden="true" />
            <span>App Guide</span>
          </NavLink>
          <NavLink
            to="/settings"
            className={({ isActive }) =>
              `ft-sidebar__link ${isActive ? 'ft-sidebar__link--active' : ''}`
            }
          >
            <Settings size={18} strokeWidth={2} aria-hidden="true" />
            <span>Settings</span>
          </NavLink>
        </div>
      </aside>

      <main className="ft-main">
        <header className="ft-desktop-bar" aria-label="Desktop toolbar">
          <div className="ft-desktop-bar__left">
            <span className="ft-desktop-bar__title">{currentViewTitle}</span>
          </div>

          <div className="ft-desktop-bar__right">
            {!isOnline ? (
              <span className="ft-sync-pill ft-sync-pill--offline" title="Working offline">
                <WifiOff size={13} strokeWidth={2} aria-hidden="true" />
                Offline{outboxItems.length > 0 ? ` (${outboxItems.length})` : ''}
              </span>
            ) : failedItems.length > 0 ? (
              <button
                type="button"
                className="ft-sync-pill ft-sync-pill--warn"
                onClick={() => void flushOutbox()}
                title="Retry pending sync"
              >
                <RefreshCw size={13} strokeWidth={2} aria-hidden="true" />
                Retry sync ({failedItems.length})
              </button>
            ) : outboxItems.length > 0 || isFlushing ? (
              <span className="ft-sync-pill ft-sync-pill--syncing">
                <span className="ft-sync-dot ft-sync-dot--syncing" aria-hidden="true" />
                Syncing…
              </span>
            ) : (
              <span className="ft-sync-pill" title="All changes saved to cloud">
                <span className="ft-sync-dot" aria-hidden="true" />
                Synced
              </span>
            )}

            <button
              type="button"
              className="ft-desktop-bar__btn"
              onClick={cycleTheme}
              aria-label={`Switch theme (current: ${themeLabel})`}
              title={`Theme: ${themeLabel} (click to switch)`}
            >
              <ThemeIcon size={15} strokeWidth={2} aria-hidden="true" />
              <span>{themeLabel}</span>
            </button>
          </div>
        </header>

        <div className="ft-main__scroll">
          <div className="ft-main__inner">
            <PwaUpdateBanner />
            <SyncStatus />
            <Outlet />
          </div>
        </div>
      </main>

      <button type="button" className="ft-fab" onClick={openAddSheet} aria-label="Add item">
        <Plus size={20} strokeWidth={2} aria-hidden="true" />
        <span>Add</span>
      </button>

      <nav className="ft-tabbar" aria-label="Bottom tabs">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `ft-tab-link ${isActive ? 'ft-tab-link--active' : ''}`
            }
          >
            <Icon size={20} strokeWidth={2} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <TaskFormSheet open={isAddSheetOpen} onClose={closeAddSheet} />

      <Toast />
    </div>
  );
}
