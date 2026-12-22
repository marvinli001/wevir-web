// `/computers`: the computers this browser is paired with. Add one (scan or paste its pairing link), open one (it
// becomes the current one and the app connects to it), rename it here, or remove it (the device key is deleted; the
// computer still lists this device until it is removed there too).

import { Button, currentLocale, describeError } from '@wevir-renderer';
import { Monitor, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { ErrorNote } from '@/components/error-note';
import { Input } from '@/components/ui/input';
import { t } from '@/i18n';
import { EmptyList, LIST_CARD, SettingsPlaceholder, SettingsRow } from '@/settings/settings-ui';
import { AddComputerDialog } from './add-computer-dialog';
import { pairingInstructions, wt } from './i18n';
import { pageUrl } from './paths';
import { ShellFrame } from './shell-frame';
import {
  type ComputerRecord,
  computerName,
  deleteComputer,
  listComputers,
  setCurrentComputerId,
  updateComputer,
} from './store';

export function ComputersPage() {
  const [computers, setComputers] = useState<ComputerRecord[]>();
  const [error, setError] = useState<string>();
  const [adding, setAdding] = useState(false);
  const reload = async () => {
    try {
      setComputers(await listComputers());
      setError(undefined);
    } catch (reason) {
      setError(describeError(reason));
    }
  };

  useEffect(() => {
    void reload();
  }, []);

  return (
    <ShellFrame
      title={wt('computers.title')}
      action={
        <Button size="sm" onClick={() => setAdding(true)} data-action="add-computer">
          <Plus data-icon="inline-start" />
          {wt('add.title')}
        </Button>
      }
    >
      {error && <ErrorNote className="mb-3 text-sm">{error}</ErrorNote>}
      {computers === undefined && !error && <SettingsPlaceholder />}
      {computers !== undefined && computers.length === 0 && (
        <EmptyList>
          <span className="mb-1 block font-medium text-foreground">{wt('computers.empty')}</span>
          {pairingInstructions()}
        </EmptyList>
      )}
      {computers !== undefined && computers.length > 0 && (
        <ul className={LIST_CARD}>
          {computers.map((computer) => (
            <ComputerRow key={computer.routeId} computer={computer} onChanged={reload} />
          ))}
        </ul>
      )}
      <AddComputerDialog open={adding} onOpenChange={setAdding} />
    </ShellFrame>
  );
}

function ComputerRow({
  computer,
  onChanged,
}: {
  computer: ComputerRecord;
  onChanged: () => Promise<void>;
}) {
  const name = computerName(computer, wt('computers.fallbackName'));
  const [mode, setMode] = useState<'view' | 'rename' | 'remove'>('view');
  const [draft, setDraft] = useState(name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const removed = computer.removedAt !== undefined;
  const last = computer.lastConnectedAt ?? computer.pairedAt;
  const time = new Intl.DateTimeFormat(currentLocale(), {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(last));

  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    try {
      await action();
    } catch (reason) {
      setError(t('settings.devices.failed', { error: describeError(reason) }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <li data-computer={computer.routeId}>
      {mode === 'rename' ? (
        <form
          className="flex flex-wrap items-center gap-2 px-4 py-3"
          onSubmit={(event) => {
            event.preventDefault();
            void run(async () => {
              const label = draft.trim();
              await updateComputer(computer.routeId, (record) => {
                const { label: _old, ...rest } = record;
                return label === '' || label === record.hostName ? rest : { ...rest, label };
              });
              await onChanged();
              setMode('view');
            });
          }}
        >
          <Input
            value={draft}
            aria-label={wt('computers.name')}
            disabled={busy}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
                setError(undefined);
                setMode('view');
              }
            }}
            maxLength={64}
            autoFocus
            onFocus={(event) => event.currentTarget.select()}
            className="flex-1 basis-36"
          />
          <div className="ml-auto flex items-center gap-2">
            <Button size="sm" type="submit" loading={busy}>
              {wt('computers.save')}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              type="button"
              disabled={busy}
              onClick={() => {
                setError(undefined);
                setMode('view');
              }}
            >
              {wt('computers.cancel')}
            </Button>
          </div>
        </form>
      ) : (
        <SettingsRow
          title={
            <span className="flex items-center gap-2">
              <Monitor aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              <span className="truncate" title={name}>
                {name}
              </span>
            </span>
          }
          description={
            removed ? wt('computers.removedThere') : wt('computers.lastConnected', { time })
          }
          control={
            <>
              {!removed && (
                <Button
                  size="sm"
                  variant="outline"
                  loading={busy}
                  onClick={() =>
                    void run(async () => {
                      await setCurrentComputerId(computer.routeId);
                      location.assign(pageUrl('app'));
                    })
                  }
                  data-action="open-computer"
                >
                  {wt('computers.open')}
                </Button>
              )}
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={wt('computers.rename')}
                title={wt('computers.rename')}
                disabled={busy}
                onClick={() => {
                  setError(undefined);
                  setDraft(name);
                  setMode('rename');
                }}
              >
                <Pencil />
              </Button>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={wt('computers.remove')}
                title={wt('computers.remove')}
                disabled={busy}
                onClick={() => {
                  setError(undefined);
                  setMode('remove');
                }}
                data-action="remove-computer"
              >
                <Trash2 />
              </Button>
            </>
          }
        />
      )}
      {error && <ErrorNote className="px-4 pb-3 text-sm">{error}</ErrorNote>}
      <ConfirmDialog
        open={mode === 'remove'}
        onOpenChange={(next) => !next && setMode('view')}
        title={t('settings.devices.removeTitle', { name })}
        confirmLabel={wt('computers.remove')}
        onConfirm={async () => {
          await deleteComputer(computer.routeId);
          await onChanged();
        }}
        failure={(error) => t('settings.devices.failed', { error })}
      >
        {wt('computers.removeConfirm')}
      </ConfirmDialog>
    </li>
  );
}
