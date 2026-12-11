type AuthStepIndicatorProps = {
  step: 1 | 2 | 3 | 4;
  label: string;
  total?: number;
};

export function AuthStepIndicator({ step, label, total }: AuthStepIndicatorProps) {
  const resolvedTotal = total ?? (step === 4 ? 4 : 3);
  const steps = Array.from({ length: resolvedTotal }, (_, i) => i + 1);
  return (
    <div>
      <div className="flex items-center gap-1.5">
        {steps.map((item) => (
          <span
            key={item}
            className={`h-1 flex-1 rounded-full ${item <= step ? "bg-blue-500" : "bg-slate-200"}`}
          />
        ))}
      </div>
      <p className="mt-2 text-[10px] font-medium uppercase tracking-[0.14em] text-slate-400">
        Tahap {step} dari {resolvedTotal} · {label}
      </p>
    </div>
  );
}
