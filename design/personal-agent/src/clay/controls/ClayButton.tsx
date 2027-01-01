'use client';

import { forwardRef, type ButtonHTMLAttributes, type PointerEvent, type ReactNode } from 'react';
import './controls.css';

export type ClayButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: 'primary' | 'secondary' | 'quiet' | 'ink' | 'danger';
  compact?: boolean;
  icon?: ReactNode;
};

// Only the face moves. Pointer offsets stay relative to the stationary hit area,
// including over the lettering, without measuring the layout on every move.
function positionLight(event: PointerEvent<HTMLButtonElement>) {
  const button = event.currentTarget;
  if (button.disabled || button.dataset.tone !== 'primary') return;
  const { offsetX, offsetY } = event.nativeEvent;
  button.style.setProperty('--clay-light-x', offsetX + 'px');
  button.style.setProperty('--clay-light-y', offsetY + 'px');
}

export const ClayButton = forwardRef<HTMLButtonElement, ClayButtonProps>(function ClayButton(
  {
    tone = 'primary',
    compact,
    icon,
    children,
    className,
    type = 'button',
    onPointerEnter,
    onPointerMove,
    onPointerDown,
    onKeyDown,
    ...props
  },
  ref,
) {
  return (
    <button
      {...props}
      ref={ref}
      type={type}
      className={['clay-button', className].filter(Boolean).join(' ')}
      data-tone={tone}
      data-compact={compact || undefined}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        // Enter fires click on keydown and skips the native Space press state.
        if (event.key !== 'Enter' || event.repeat || event.defaultPrevented) return;
        const button = event.currentTarget;
        button.dataset.keyPress = '';
        window.setTimeout(() => delete button.dataset.keyPress, 100);
      }}
      onPointerEnter={(event) => {
        positionLight(event);
        onPointerEnter?.(event);
      }}
      onPointerMove={(event) => {
        positionLight(event);
        onPointerMove?.(event);
      }}
      onPointerDown={(event) => {
        positionLight(event);
        onPointerDown?.(event);
      }}
    >
      <span className="clay-button__face">
        {tone === 'primary' && <span className="clay-button__light" aria-hidden="true" />}
        {icon && (
          <span className="clay-button__icon" aria-hidden="true">
            {icon}
          </span>
        )}
        {children}
      </span>
    </button>
  );
});

export const ClayIconButton = forwardRef<HTMLButtonElement, ClayButtonProps>(function ClayIconButton(
  { className, tone = 'secondary', ...props },
  ref,
) {
  return (
    <ClayButton
      {...props}
      ref={ref}
      tone={tone}
      className={['clay-icon-button', className].filter(Boolean).join(' ')}
    />
  );
});
