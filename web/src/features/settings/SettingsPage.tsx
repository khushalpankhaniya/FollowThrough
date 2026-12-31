import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Download, MonitorDown, RefreshCw, Upload } from 'lucide-react';
import { BottomSheet, Button, SectionHeader, Select } from '../../components';
import { formatLocalDate } from '../../domain/dates';
import {
  applyImportedBundle,
  buildExportBundle,
  parseAndValidateBackup,
  type ExportBundle,
} from '../../lib/exportImport';
import { flushOutbox, useOutboxSync } from '../../lib/outbox';
import { promptPwaInstall, usePwaInstallStore } from '../../lib/pwa';
import { useOutboxStore } from '../../store/outboxStore';
import { useUiStore } from '../../store/uiStore';
import type { ThemeMode } from '../../theme/tokens';
import { useProfileQuery, useUpdateProfileMutation } from '../plan/queries';

const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export function SettingsPage() {
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const showToast = useUiStore((s) => s.showToast);
  const queryClient = useQueryClient();

  const profileQuery = useProfileQuery();
  const updateProfile = useUpdateProfileMutation();

  const [capacityInput, setCapacityInput] = useState(
    String(profileQuery.data?.day_capacity_minutes ?? 180),
  );
  const weekStartsOn = String(profileQuery.data?.week_starts_on ?? 1);

  useEffect(() => {
    if (profileQuery.data) {
      setCapacityInput(String(profileQuery.data.day_capacity_minutes));
    }
  }, [profileQuery.data]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importPreview, setImportPreview] = useState<ExportBundle | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [lastExportAt, setLastExportAt] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      return window.localStorage.getItem('ft_last_export_at_v1');
    } catch {
      return null;
    }
  });
  const [installStatus, setInstallStatus] = useState<string | null>(null);

  const deferredPrompt = usePwaInstallStore((s) => s.deferredPrompt);
  const isStandalone = usePwaInstallStore((s) => s.isStandalone);
  const isInstalled = usePwaInstallStore((s) => s.isInstalled);
  const { isOnline } = useOutboxSync();
  const outboxItems = useOutboxStore((s) => s.items);
  const isFlushing = useOutboxStore((s) => s.isFlushing);
  const lastSyncedAt = useOutboxStore((s) => s.lastSyncedAt);

  const handleInstallApp = async () => {
    const outcome = await promptPwaInstall();
    if (outcome === 'accepted') {
      setInstallStatus('Installation started. FollowThrough will open in its own window.');
    } else if (outcome === 'dismissed') {
      setInstallStatus('Installation cancelled. You can install anytime from Settings or your browser.');
    }
  };

  const handleSaveCapacity = async () => {
    const parsed = Number(capacityInput);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 1440) {
      showToast({ message: 'Capacity must be between 0 and 1440 minutes' });
      return;
    }
    await updateProfile.mutateAsync({ day_capacity_minutes: parsed });
    showToast({ message: 'Saved daily capacity' });
  };

  const handleExport = () => {
    const bundle = buildExportBundle(queryClient);
    const json = JSON.stringify(bundle, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `followthrough-backup-${formatLocalDate(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
    const exportedIso = new Date().toISOString();
    try {
      window.localStorage.setItem('ft_last_export_at_v1', exportedIso);
      setLastExportAt(exportedIso);
    } catch {
      // Ignore storage errors
    }
    showToast({ message: 'Exported JSON backup' });
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const validated = parseAndValidateBackup(text);
      setImportError(null);
      setImportPreview(validated);
    } catch (err) {
      setImportPreview(null);
      setImportError(err instanceof Error ? err.message : 'Could not read backup file.');
    }
  };

  const handleConfirmImport = () => {
    if (!importPreview) return;
    applyImportedBundle(queryClient, importPreview);
    setImportPreview(null);
    showToast({ message: 'Backup imported' });
  };

  return (
    <section aria-labelledby="settings-heading">
      <header className="ft-page-header">
        <div>
          <h1 id="settings-heading" className="ft-page-title">
            Settings
          </h1>
          <p className="ft-page-subtitle">Appearance, planning defaults, and backup</p>
        </div>
      </header>

      <div className="ft-settings-grid">
        <div>
          <SectionHeader title="Planning defaults" meta="Daily available time and week start" />
          <div className="ft-card ft-form">
        <div className="ft-field-row">
          <div className="ft-field">
            <label className="ft-label" htmlFor="settings-capacity">
              Available minutes per day
            </label>
            <div className="ft-input-group">
              <input
                id="settings-capacity"
                type="number"
                min={0}
                max={1440}
                className="ft-input"
                value={capacityInput}
                onChange={(e) => setCapacityInput(e.target.value)}
              />
              <Button variant="secondary" onClick={() => void handleSaveCapacity()}>
                Save
              </Button>
            </div>
          </div>

          <div className="ft-field">
            <label className="ft-label" htmlFor="settings-week-start">
              Week starts on
            </label>
            <Select
              id="settings-week-start"
              aria-label="Week starts on"
              value={weekStartsOn}
              onChange={(next) => {
                void updateProfile.mutateAsync({ week_starts_on: Number(next) });
                showToast({ message: 'Updated week start' });
              }}
              options={[
                { value: '1', label: 'Monday' },
                { value: '0', label: 'Sunday' },
                { value: '6', label: 'Saturday' },
              ]}
            />
          </div>
        </div>
        </div>
        </div>

        <div>
          <SectionHeader title="Theme" meta="Choose System, Light, or Dark" />
          <div className="ft-card" style={{ display: 'flex', gap: 'var(--ft-space-2)', flexWrap: 'wrap' }}>
            {THEME_OPTIONS.map((option) => (
              <Button
                key={option.value}
                variant={theme === option.value ? 'primary' : 'secondary'}
                aria-pressed={theme === option.value}
                onClick={() => setTheme(option.value)}
              >
                {option.label}
              </Button>
            ))}
          </div>
        </div>

        <div>
          <SectionHeader title="Desktop App" meta="Install FollowThrough on Windows" />
          <div className="ft-card" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--ft-space-2)' }}>
            {isStandalone || isInstalled ? (
              <p style={{ margin: 0, color: 'var(--ft-text-muted)' }}>
                FollowThrough is installed and ready in its own app window.
              </p>
            ) : deferredPrompt ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--ft-space-3)', flexWrap: 'wrap' }}>
                <Button variant="primary" onClick={() => void handleInstallApp()}>
                  <MonitorDown size={16} strokeWidth={2} aria-hidden="true" />
                  Install App
                </Button>
                <span className="ft-section-meta">
                  Pin to Windows Start menu or taskbar for quick access.
                </span>
              </div>
            ) : (
              <p style={{ margin: 0, color: 'var(--ft-text-muted)' }}>
                In Microsoft Edge or Google Chrome, click the <strong>Install</strong> icon in the address bar (or browser menu → Apps → Install FollowThrough).
              </p>
            )}
            {installStatus ? <p className="ft-section-meta" style={{ margin: 0 }}>{installStatus}</p> : null}
            <p className="ft-section-meta" style={{ margin: 0 }}>
              Safe updates: new versions prompt you with an <strong>Update</strong> banner and never interrupt editing or clear local data.
            </p>
            <div style={{ display: 'flex', gap: 'var(--ft-space-3)', flexWrap: 'wrap', paddingTop: 'var(--ft-space-1)' }}>
              <Link to="/guide" className="ft-btn ft-btn--text" style={{ textDecoration: 'none' }}>
                App Guide
              </Link>
              <Link to="/welcome" className="ft-btn ft-btn--text" style={{ textDecoration: 'none' }}>
                Welcome screen
              </Link>
            </div>
          </div>
        </div>

        <div>
          <SectionHeader title="Sync details" meta="Cloud & offline outbox" />
          <div className="ft-card" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--ft-space-3)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--ft-space-2)', flexWrap: 'wrap' }}>
              <span className={`ft-badge ${isOnline ? 'ft-badge--primary' : 'ft-badge--warning'}`}>
                {isOnline ? 'Online' : 'Offline'}
              </span>
              <span className="ft-section-meta">
                Pending: {outboxItems.length} ·{' '}
                {lastSyncedAt
                  ? `Last sync: ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
                  : 'Last sync: Ready'}
              </span>
            </div>
            <div>
              <Button
                variant="secondary"
                disabled={!isOnline || isFlushing || outboxItems.length === 0}
                onClick={() => void flushOutbox()}
              >
                <RefreshCw size={15} strokeWidth={2} aria-hidden="true" />
                {isFlushing ? 'Syncing…' : 'Sync now'}
              </Button>
            </div>
          </div>
        </div>

        <div>
          <SectionHeader title="Data backup" meta="Export or import a JSON backup" />
          <div className="ft-card" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--ft-space-3)' }}>
            <div className="ft-recovery-guide" style={{ marginBottom: 0 }}>
              <span className="ft-recovery-guide__step">1. Export JSON</span>
              <span className="ft-recovery-guide__step">→ 2. Validate schema</span>
              <span className="ft-recovery-guide__step">→ 3. Preview counts</span>
              <span className="ft-recovery-guide__step">→ 4. Safe merge</span>
            </div>
            <div style={{ display: 'flex', gap: 'var(--ft-space-2)', flexWrap: 'wrap' }}>
              <Button variant="secondary" onClick={handleExport}>
                <Download size={16} strokeWidth={2} aria-hidden="true" />
                Export JSON
              </Button>
              <Button variant="secondary" onClick={() => fileInputRef.current?.click()}>
                <Upload size={16} strokeWidth={2} aria-hidden="true" />
                Import JSON
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                style={{ display: 'none' }}
                aria-label="Import JSON backup file"
                onChange={(e) => void handleFileChange(e)}
              />
            </div>
            {importError ? <p className="ft-field-error">{importError}</p> : null}
            {lastExportAt ? (
              <p className="ft-section-meta" style={{ margin: 0 }}>
                Last export: {new Date(lastExportAt).toLocaleString()}
              </p>
            ) : null}
          </div>
        </div>
      </div>

      <BottomSheet
        open={Boolean(importPreview)}
        title="Confirm import"
        onClose={() => setImportPreview(null)}
      >
        {importPreview ? (
          <div className="ft-form">
            <p style={{ margin: 0, color: 'var(--ft-text-muted)' }}>
              Ready to import backup (schema v{importPreview.schemaVersion}):
            </p>
            <ul style={{ margin: 0, paddingLeft: '20px', color: 'var(--ft-text)' }}>
              <li>{importPreview.tasks.length} task(s)</li>
              <li>{importPreview.routines.length} routine(s)</li>
              <li>{importPreview.lists.length} category/categories</li>
              <li>{importPreview.routine_logs.length} routine log(s)</li>
              <li>{importPreview.weekly_reviews?.length ?? 0} weekly reflection(s)</li>
            </ul>
            <div className="ft-form__actions">
              <Button variant="secondary" onClick={() => setImportPreview(null)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={handleConfirmImport}>
                Confirm import
              </Button>
            </div>
          </div>
        ) : null}
      </BottomSheet>
    </section>
  );
}
