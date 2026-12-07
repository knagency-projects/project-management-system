"use client";
import { useFormStatus } from "react-dom";
import { useLinkStatus } from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./ui";

export function Spinner({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={`animate-spin ${className}`}>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** A submit button that shows a spinner and blocks double clicks while its form is saving. */
export function SubmitButton({ children, className = "", name, value, disabled, formAction, icon, pendingText, ariaLabel, spinnerOnly }: {
  children?: ReactNode; className?: string; name?: string; value?: string; disabled?: boolean; icon?: string; pendingText?: string; ariaLabel?: string; spinnerOnly?: boolean;
  formAction?: (fd: FormData) => void | Promise<void>;
}) {
  const { pending, data } = useFormStatus();
  // When a form has several submit buttons, only the one that was pressed shows the spinner.
  const mine = pending && (!name || data?.get(name) === value);
  return (
    <button type="submit" name={name} value={value} formAction={formAction} disabled={disabled || pending} aria-busy={mine || undefined} aria-label={ariaLabel} className={`${className} disabled:cursor-wait`}>
      {mine ? <Spinner size={spinnerOnly ? 14 : 16} /> : icon ? <Icon name={icon} size={16} stroke={2} /> : null}
      {mine && spinnerOnly ? null : mine && pendingText ? pendingText : children}
    </button>
  );
}

/** Goes inside a nav <Link>: swaps the link's icon for a spinner while that page is loading. */
export function NavIcon({ name, size = 19 }: { name: string; size?: number }) {
  const { pending } = useLinkStatus();
  return pending ? <Spinner size={size - 2} /> : <Icon name={name} size={size} />;
}
