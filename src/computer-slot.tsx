// The app's sidebar entry for the computer this page is connected to: its name, the connection state, and the way back
// to the computer list.
import { StatusDot, type StatusTone, useHostConnection } from '@wevir-renderer';
import { Monitor } from 'lucide-react';
import { type WebMessageKey, wt } from './i18n';
import { pageUrl } from './paths';
import { type ComputerRecord, computerName } from './store';

type ConnectionStatus = ReturnType<typeof useHostConnection>['view']['status'];
const STATES: Record<ConnectionStatus, { tone: StatusTone; label: WebMessageKey }> = {
  connecting: { tone: 'accent', label: 'state.connecting' },
  connected: { tone: 'success', label: 'state.connected' },
  reconnecting: { tone: 'warning', label: 'state.reconnecting' },
  closed: { tone: 'danger', label: 'state.closed' },
  failed: { tone: 'danger', label: 'state.closed' },
};

export function ComputerSlot({ computer }: { computer: ComputerRecord }) {
  const { view } = useHostConnection();
  const state = STATES[view.status];
  return (
    <a
      href={pageUrl('computers')}
      title={wt('computers.title')}
      data-testid="web-computer"
      data-state={view.status}
      className="mb-0.5 flex h-9 w-full min-w-0 items-center gap-2.5 rounded-lg px-2 text-base outline-none transition-colors duration-150 ease-smooth hover:bg-sidebar-accent/70 focus-visible:focus-ring"
    >
      <Monitor className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="min-w-0 flex-1 truncate">
        {computerName(computer, wt('computers.fallbackName'))}
      </span>
      <StatusDot tone={state.tone} label={wt(state.label)} />
    </a>
  );
}
