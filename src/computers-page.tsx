// `/computers`: the computers this browser is paired with. Add one (scan or paste its pairing link), open one (it
// becomes the current one and the app connects to it), rename it here, or remove it (the device key is deleted; the
// computer still lists this device until it is removed there too).

import { Button, currentLocale, describeError } from '@wevir-renderer';
import { Monitor, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AnimatedRows } from '@/components/animated-rows';
import { Collapse } from '@/components/collapse';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { IconButton } from '@/components/icon-button';
import { Input } from '@/components/ui/input';
import { t } from '@/i18n';
import { formatRelativeTime } from '@/session/subagent-model';
import { EmptyList, LIST_CARD, NoticeBanner, SettingsPlaceholder } from '@/settings/settings-ui';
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
      <NoticeBanner notice={error ? { tone: 'error', text: error } : undefined} className="mb-3" />
      <AnimatedRows
        items={computers}
        keyOf={(computer) => computer.routeId}
        className={LIST_CARD}
        empty={
          computers === undefined ? (
            !error && <SettingsPlaceholder />
          ) : (
            <EmptyList>
              <span className="mb-1 flex items-center justify-center gap-2 font-medium text-foreground">
                <Monitor aria-hidden className="size-4" />
                {wt('computers.empty')}
              </span>
              {pairingInstructions()}
            </EmptyList>
          )
        }
      >
        {(computer) => <ComputerRow computer={computer} onChanged={reload} />}
      </AnimatedRows>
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
    <div data-computer={computer.routeId}>
      <div className="flex min-h-16 flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5">
        <div className="flex min-w-0 flex-1 basis-36 items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted/70">
            <Monitor aria-hidden className="size-4.5" />
          </span>
          <div className="min-w-0">
            <div className="truncate text-sm font-medium" title={name}>
              {name}
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              {removed ? (
                wt('computers.removedThere')
              ) : (
                <time dateTime={last} title={time}>
                  {wt('computers.lastConnected', { time: formatRelativeTime(last, Date.now()) })}
                </time>
              )}
            </div>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-1">
          {!removed && (
            <Button
              size="sm"
              variant="outline"
              loading={busy && mode === 'view'}
              disabled={mode === 'rename'}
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
          <IconButton
            label={wt('computers.rename')}
            disabled={busy}
            aria-expanded={mode === 'rename'}
            onClick={() => {
              setError(undefined);
              setDraft(name);
              setMode(mode === 'rename' ? 'view' : 'rename');
            }}
          >
            <Pencil />
          </IconButton>
          <IconButton
            label={wt('computers.remove')}
            disabled={busy || mode === 'rename'}
            onClick={() => {
              setError(undefined);
              setMode('remove');
            }}
            data-action="remove-computer"
          >
            <Trash2 />
          </IconButton>
        </div>
      </div>
      <Collapse open={mode === 'rename'} motion="height">
        <form
          className="flex flex-wrap items-center gap-2 border-t border-border bg-muted/25 px-4 py-3"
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
      </Collapse>
      <NoticeBanner
        notice={error ? { tone: 'error', text: error } : undefined}
        className="px-4 py-2"
      />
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
    </div>
  );
}
