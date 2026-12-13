import { CheckCircle2, Loader2 } from 'lucide-react';

const STAGES = ['Uploading', 'Extracting', 'Scanning', 'Building report'];

export default function ProgressSteps({ currentStep = 0 }) {
  return (
    <div className="rounded-xl border border-emerald-500/30 bg-slate-950/80 p-5 text-slate-200">
      <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-emerald-400">
        Scan Pipeline Running
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {STAGES.map((stage, idx) => {
          const done = idx < currentStep;
          const active = idx === currentStep;

          return (
            <div
              key={stage}
              className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-xs font-medium transition ${
                done
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : active
                    ? 'border-cyan-500/50 bg-cyan-500/10 text-cyan-300'
                    : 'border-slate-800 bg-slate-900/50 text-slate-500'
              }`}
            >
              {done ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              ) : active ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-cyan-400" />
              ) : (
                <span className="h-2 w-2 shrink-0 rounded-full bg-slate-700" />
              )}
              <span>{stage}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
