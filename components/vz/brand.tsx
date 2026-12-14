'use client';
import { cn } from '@/lib/utils';

/** The Vickyzomine Classroom wordmark used across setup, onboarding and home. */
export function Wordmark({ className, size = 'md' }: { className?: string; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <div
      className={cn(
        'font-semibold tracking-tight leading-tight select-none',
        size === 'sm' && 'text-lg',
        size === 'md' && 'text-2xl',
        size === 'lg' && 'text-4xl md:text-5xl',
        className,
      )}
    >
      <span className="text-slate-500 dark:text-slate-400">Vickyzomine</span>{' '}
      <span className="bg-gradient-to-r from-violet-500 to-indigo-500 bg-clip-text text-transparent">
        AI Classroom
      </span>
    </div>
  );
}

/** Soft background used by the full-screen setup and onboarding pages. */
export function VzBackdrop({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-hidden bg-slate-50 text-slate-900 dark:bg-[#0b0d17] dark:text-slate-100">
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <div className="absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-violet-500/15 blur-3xl" />
        <div className="absolute bottom-0 right-[-10%] h-[420px] w-[520px] rounded-full bg-indigo-500/10 blur-3xl" />
      </div>
      <div className="relative">{children}</div>
    </div>
  );
}

export function StepDots({ step, labels }: { step: number; labels: string[] }) {
  return (
    <ol className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
      {labels.map((label, i) => (
        <li key={label} className="flex items-center gap-2">
          <span
            className={cn(
              'flex h-6 w-6 items-center justify-center rounded-full border text-[11px]',
              i < step && 'border-emerald-500 bg-emerald-500 text-white',
              i === step && 'border-violet-500 bg-violet-500 text-white',
              i > step && 'border-slate-300 dark:border-slate-700',
            )}
          >
            {i < step ? '✓' : i + 1}
          </span>
          <span className={cn('hidden sm:inline', i === step && 'text-slate-900 dark:text-white')}>{label}</span>
          {i < labels.length - 1 && <span className="mx-1 h-px w-6 bg-slate-300 dark:bg-slate-700" />}
        </li>
      ))}
    </ol>
  );
}
