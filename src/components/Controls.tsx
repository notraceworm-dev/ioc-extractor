import { HelpCircle } from "lucide-react";
import { useId, type ReactNode } from "react";

interface InfoTipProps {
  label: string;
  children: ReactNode;
}

/** Small help affordance. The tooltip text is also reachable by keyboard. */
export function InfoTip({ label, children }: InfoTipProps) {
  const id = useId();
  return (
    <span className="tip-wrap group">
      <button
        type="button"
        className="inline-flex items-center rounded-full text-muted hover:text-accent"
        aria-label={label}
        aria-describedby={id}
      >
        <HelpCircle size={14} aria-hidden="true" />
      </button>
      <span className="tip" role="tooltip" id={id}>
        {children}
      </span>
    </span>
  );
}

interface ToggleProps {
  id: string;
  label: string;
  description?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function Toggle({ id, label, description, checked, onChange }: ToggleProps) {
  return (
    <div className="flex items-start gap-3">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 h-4 w-4 shrink-0 accent-[var(--color-accent)]"
      />
      <div className="min-w-0">
        <label htmlFor={id} className="cursor-pointer text-sm font-medium">
          {label}
        </label>
        {description ? <p className="mt-0.5 text-xs leading-relaxed text-muted">{description}</p> : null}
      </div>
    </div>
  );
}
