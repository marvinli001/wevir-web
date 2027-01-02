import { BrandMark } from '@wevir-renderer';
import { type ReactNode, useEffect } from 'react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { TooltipProvider } from '@/components/ui/tooltip';

/** The shell's pages: the brand mark, a title (with an action beside it) and one column. */
export function ShellFrame({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  // Standalone pages have no Host connection or SplashGate to wait for.
  useEffect(() => {
    const splash = document.getElementById('splash');
    if (!splash) return;
    splash.dataset.leaving = '';
    const timer = window.setTimeout(() => splash.remove(), 320);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <TooltipProvider>
      <main className="app-shell flex h-full flex-col p-2 text-foreground">
        <div className="surface-card flex min-h-0 flex-1 flex-col overflow-hidden">
          <header className="mx-auto flex max-h-1/2 w-full max-w-xl shrink-0 flex-wrap items-center justify-between gap-3 overflow-y-auto px-4 pt-[clamp(1rem,8dvh,4rem)] pb-4 sm:px-6">
            <div className="flex min-h-9 min-w-0 items-center gap-3">
              <BrandMark className="size-6 shrink-0 text-brand" />
              <h1 className="min-w-0 text-2xl leading-tight font-semibold tracking-tight wrap-anywhere">
                {title}
              </h1>
            </div>
            {action}
          </header>
          <ScrollArea className="min-h-0 flex-1" fade>
            <div className="mx-auto w-full max-w-xl px-4 pt-1 pb-6 sm:px-6">{children}</div>
          </ScrollArea>
        </div>
      </main>
    </TooltipProvider>
  );
}
