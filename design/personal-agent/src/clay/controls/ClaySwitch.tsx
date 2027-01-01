'use client';

import { forwardRef, type ButtonHTMLAttributes } from 'react';
import './controls.css';

export type ClaySwitchProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
  label?: string;
};

export const ClaySwitch = forwardRef<HTMLButtonElement, ClaySwitchProps>(function ClaySwitch(
  { checked, onCheckedChange, label, className, onClick, ...props },
  ref,
) {
  return (
    <button
      aria-label={label}
      {...props}
      ref={ref}
      type="button"
      role="switch"
      aria-checked={checked}
      className={['clay-switch', className].filter(Boolean).join(' ')}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) onCheckedChange(!checked);
      }}
    >
      <span className="clay-switch__track" aria-hidden="true" />
    </button>
  );
});
