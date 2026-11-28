import type { ButtonHTMLAttributes, ReactNode } from "react";

/** Selector tipo pastilla (tallas, categorías). Accesible: usa button con aria-pressed. */
export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  children: ReactNode;
}

export function Chip({ selected = false, className = "", children, ...rest }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={`sl-chip ${selected ? "sl-chip--on" : ""} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
