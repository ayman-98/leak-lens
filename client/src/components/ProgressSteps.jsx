import { CheckCircle2, Loader2 } from 'lucide-react';

const DEFAULT_STAGES = ['Uploading', 'Extracting', 'Scanning', 'Building report'];

export default function ProgressSteps({
  currentStep = 0,
  stages = DEFAULT_STAGES,
  statusMessage = '',
}) {
  return (
    <div className="rounded-xl border border-zinc-800 bg-black p-4 text-zinc-200">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
          Scan Pipeline Running
        </span>
        {statusMessage && (
          <span className="font-mono text-xs text-zinc-400">{statusMessage}</span>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {stages.map((stage, idx) => {
          const done = idx < currentStep;
          const active = idx === currentStep;

          return (
            <div
              key={stage}
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition ${
                done
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                  : active
                    ? 'border-zinc-700 bg-zinc-900 text-white'
                    : 'border-zinc-800/80 bg-zinc-950 text-zinc-500'
              }`}
            >
              {done ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              ) : active ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-emerald-400" />
              ) : (
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-zinc-700" />
              )}
              <span>{stage}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
