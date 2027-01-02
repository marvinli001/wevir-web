// `/pair#…`: the page a pairing link opens. Shows which computer, takes this device's name, pairs through the relay and
// waits for the computer's user to allow it, then opens the app.

import { DEVICE_NAME_MAX_LENGTH } from '@wevir/protocol';
import { Button, describeError, StatusDot } from '@wevir-renderer';
import { ArrowLeft } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ErrorNote } from '@/components/error-note';
import { AnimatedHeight } from '@/components/transition-content';
import { buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { x25519Supported } from './device-key';
import { defaultDeviceName } from './device-name';
import { wt } from './i18n';
import { pairComputer, parsePairingFragment } from './pairing';
import { pageUrl } from './paths';
import { ShellFrame } from './shell-frame';

type Step =
  | { kind: 'idle' }
  | { kind: 'connecting' }
  | { kind: 'awaiting'; hostName: string }
  | { kind: 'failed'; error: string };

export function PairPage({ fragment }: { fragment: string }) {
  const link = useMemo(() => parsePairingFragment(fragment), [fragment]);
  const [name, setName] = useState(() => defaultDeviceName(navigator.userAgent));
  const [step, setStep] = useState<Step>({ kind: 'idle' });
  const [supported, setSupported] = useState<boolean>();
  const abort = useRef<AbortController | undefined>(undefined);

  useEffect(() => {
    void x25519Supported().then(setSupported);
    return () => abort.current?.abort(new Error('left the page'));
  }, []);

  if (link.kind !== 'ok') {
    return (
      <ShellFrame title={wt('pair.invalid')}>
        {link.kind === 'no_relay' && (
          <ErrorNote className="text-sm">{wt('pair.noRelay')}</ErrorNote>
        )}
        <a
          className={buttonVariants({ variant: 'outline', size: 'sm' })}
          href={pageUrl('computers')}
        >
          <ArrowLeft data-icon="inline-start" />
          {wt('computers.title')}
        </a>
      </ShellFrame>
    );
  }

  const hostName = link.payload.hostName ?? wt('computers.fallbackName');
  const busy = step.kind === 'connecting' || step.kind === 'awaiting';
  const trimmed = name.trim();

  const pair = async () => {
    abort.current = new AbortController();
    setStep({ kind: 'connecting' });
    try {
      await pairComputer({
        payload: link.payload,
        deviceName: trimmed,
        signal: abort.current.signal,
        onAwaitingApproval: ({ host }) =>
          setStep({ kind: 'awaiting', hostName: host.hostName ?? hostName }),
      });
      location.replace(pageUrl('app'));
    } catch (error) {
      setStep({ kind: 'failed', error: describeError(error) });
    }
  };

  return (
    <ShellFrame title={wt('pair.title', { name: hostName })}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy && trimmed !== '' && supported) void pair();
        }}
      >
        <label htmlFor="device-name" className="block space-y-1.5">
          <span className="text-sm font-medium">{wt('pair.deviceName')}</span>
          <Input
            value={name}
            maxLength={DEVICE_NAME_MAX_LENGTH}
            disabled={busy}
            onChange={(event) => setName(event.target.value)}
            id="device-name"
            data-testid="device-name"
          />
        </label>
        <Button
          type="submit"
          className="w-full"
          disabled={trimmed === '' || supported !== true}
          loading={busy}
          data-testid="pair"
        >
          {step.kind === 'failed' ? wt('pair.retry') : wt('pair.submit')}
        </Button>
        <AnimatedHeight contentKey={step.kind}>
          {(step.kind === 'connecting' || step.kind === 'awaiting') && (
            <p
              role="status"
              data-testid={step.kind}
              className="flex items-center gap-2 text-sm wrap-anywhere text-soft-foreground"
            >
              <StatusDot tone={step.kind === 'awaiting' ? 'warning' : 'accent'} />
              {step.kind === 'awaiting'
                ? wt('pair.awaiting', { name: step.hostName })
                : wt('pair.connecting')}
            </p>
          )}
          {step.kind === 'failed' && (
            <ErrorNote className="text-sm">{wt('pair.failed', { error: step.error })}</ErrorNote>
          )}
          {supported === false && (
            <ErrorNote className="text-sm">{wt('pair.unsupported')}</ErrorNote>
          )}
        </AnimatedHeight>
      </form>
    </ShellFrame>
  );
}
