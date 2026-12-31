import { Check } from 'lucide-react';

export interface CheckboxProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}

export function Checkbox({ checked, onChange, label, disabled = false }: CheckboxProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className="ft-checkbox-btn"
      onClick={() => onChange(!checked)}
    >
      <span className={`ft-checkbox-box ${checked ? 'ft-checkbox-box--checked' : ''}`}>
        {checked ? <Check size={14} strokeWidth={2.5} aria-hidden="true" /> : null}
      </span>
    </button>
  );
}
