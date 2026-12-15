/** Small shared building blocks. */
import { LoaderCircle } from "lucide-react";
import type { ButtonHTMLAttributes, InputHTMLAttributes } from "react";

const VARIANTS = {
  primary: "bg-cobalt text-white hover:bg-cobalt-dark",
  secondary: "bg-white ring-1 ring-line-strong ring-inset hover:bg-mist",
  danger: "bg-red-700 text-white hover:bg-red-800",
};

export function Button({
  variant = "secondary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof VARIANTS }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[0.9375rem] leading-5 font-semibold whitespace-nowrap transition-colors disabled:opacity-60 ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}

/** Icon-only button. Set aria-pressed for toggles; it also controls the highlight. */
export function IconButton({
  label,
  ...props
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="rounded-xl p-2.5 text-muted transition-colors hover:bg-mist hover:text-ink disabled:opacity-40 aria-pressed:bg-cobalt aria-pressed:text-white"
      {...props}
    />
  );
}

/** Labelled input with an optional hint below it. */
export function TextField({
  label,
  hint,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  return (
    <label className="block font-semibold">
      {label}
      <input
        className="mt-1.5 w-full rounded-xl border border-line-strong bg-white px-4 py-3 font-normal"
        {...props}
      />
      {hint && <span className="mt-1.5 block text-sm font-normal text-muted">{hint}</span>}
    </label>
  );
}

export function Spinner({ label }: { label: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-24 text-muted">
      <LoaderCircle size={20} className="animate-spin text-cobalt" />
      {label}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-4 px-4 py-24 text-center">
      <p className="text-lg">{message}</p>
      {onRetry && <Button onClick={onRetry}>Try again</Button>}
    </div>
  );
}
