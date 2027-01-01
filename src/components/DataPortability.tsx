import { useRef, useState } from 'react';
import { doc, getDocs, Timestamp } from 'firebase/firestore';
import { reloadFromServer } from '@/db/firebase';
import { ToolPage } from '@/components/layout/ToolPage';
import { ConfirmDialog } from './ConfirmDialog';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { householdCol } from '@/db/householdRef';
import { commitInChunks } from '@/db/batch';
import { BACKUP_COLLECTIONS, BACKUP_VERSION, readBackup, restoredCollections, reviveTimestamps } from '@/db/backupFormat';
import type { ExportData } from '@/db/types';
import { formatDotDate, toISODate, todayISO } from '@/utils/format';
import { richText } from '@/components/ui/richText';
import { t } from '@/i18n/t';

interface DataPortabilityProps {
  /** After a restore: back to the app. */
  onRestored: () => void;
}

const col = householdCol;

// Download everything as one JSON file, or replace everything with one.
export function DataPortability({ onRestored }: DataPortabilityProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<ExportData | null>(null);
  const [importError, setImportError] = useState('');
  const [reloading, setReloading] = useState(false);
  const [importSuccess, setImportSuccess] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleExport() {
    const snaps = await Promise.all(BACKUP_COLLECTIONS.map((name) => getDocs(col(name))));
    const data = {
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      ...Object.fromEntries(BACKUP_COLLECTIONS.map((name, i) => [name, snaps[i].docs.map((d) => ({ id: d.id, ...d.data() }))])),
    } as ExportData;

    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `finance-backup-${todayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError('');
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = readBackup(String(ev.target?.result ?? ''));
      if (typeof result === 'string') setImportError(result);
      else setPendingImport(result);
    };
    reader.readAsText(file);
  }

  // Replaces each collection the backup holds; older backups leave newer collections as they are.
  async function confirmImport() {
    if (!pendingImport) return;
    const backup = pendingImport;
    setPendingImport(null);
    setBusy(true);
    try {
      // The backup is written first, over what's there; only then is what it
      // doesn't hold taken away. Stopping partway never leaves a list empty.
      const names = restoredCollections(backup);
      const toTimestamp = (t: { seconds: number; nanoseconds: number }) => new Timestamp(t.seconds, t.nanoseconds);
      const written = new Map<string, Set<string>>(names.map((name) => [name, new Set<string>()]));
      await commitInChunks(names.flatMap((name) =>
        (backup[name] ?? []).map((item) => {
          const { id: savedId, ...data } = item as { id?: string };
          const id = savedId ?? crypto.randomUUID();
          written.get(name)!.add(id);
          return (batch) => batch.set(doc(col(name), id), reviveTimestamps(data, toTimestamp));
        })));
      const snaps = await Promise.all(names.map(async (name) => ({ name, snap: await getDocs(col(name)) })));
      await commitInChunks(snaps.flatMap(({ name, snap }) =>
        snap.docs.filter((d) => !written.get(name)!.has(d.id)).map((d) => (batch) => batch.delete(d.ref))));
      setImportSuccess(true);
      setTimeout(() => { setImportSuccess(false); onRestored(); }, 1500);
    } catch (err) {
      console.error('Restore failed', err);
      setImportError(t('The restore stopped partway. Check the connection and restore the same file again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <ToolPage title={t('Backup & restore')} width="max-w-xl">
        <div className="space-y-4 p-5 sm:p-5">
          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-fg">{t('Export')}</h3>
            <p className="text-xs text-fg-muted">{t('Download all your data as a JSON file.')}</p>
            <Button block icon="backup" onClick={handleExport}>{t('Download backup')}</Button>
          </section>

          <section className="space-y-2 border-t border-line pt-5">
            <h3 className="text-sm font-semibold text-fg">{t('Restore')}</h3>
            <p className="text-xs text-fg-muted">
              {richText(t('Restore from a backup file. {warning}'), { warning: <strong className="text-fg">{t('Replaces all current data.')}</strong> })}
            </p>
            <input ref={fileInputRef} type="file" accept=".json,application/json" onChange={handleFileChange} className="hidden" />
            <button
              type="button" disabled={busy} onClick={() => fileInputRef.current?.click()}
              className={`flex h-11 w-full items-center justify-center gap-2 rounded-control border-2 border-dashed text-sm font-medium transition-colors ${
                importSuccess ? 'border-success bg-success/10 text-success' : 'border-line-strong text-fg-muted hover:bg-hover hover:text-fg'
              }`}
            >
              <Icon name={importSuccess ? 'check' : 'import'} className="size-4" />
              {busy ? t('Restoring…') : importSuccess ? t('Restored successfully') : t('Choose backup file')}
            </button>
            {importError && <p className="text-xs text-danger">{importError}</p>}
          </section>

          <section className="space-y-2 border-t border-line pt-5">
            <h3 className="text-sm font-semibold text-fg">{t('This device’s copy')}</h3>
            <p className="text-xs text-fg-muted">
              {t('If this device shows old data or saves never finish, reload everything from the server. Changes that haven’t reached the server yet are lost.')}
            </p>
            <Button block variant="secondary" icon="repeat" disabled={reloading} onClick={() => { setReloading(true); void reloadFromServer(); }}>
              {reloading ? t('Reloading…') : t('Reload from the server')}
            </Button>
          </section>
        </div>
      </ToolPage>

      {pendingImport && (
        <ConfirmDialog
          message={t('This will replace all current data with the backup from {date}. This cannot be undone.', { date: formatDotDate(toISODate(new Date(pendingImport.exportedAt))) })}
          confirmLabel={t('Restore')} variant="warning"
          onConfirm={confirmImport} onCancel={() => setPendingImport(null)} />
      )}
    </>
  );
}
