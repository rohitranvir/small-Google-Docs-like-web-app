/** Logo: a page with a folded corner, built from the same shapes as the covers. */
export function Brand({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-2.5 font-display text-2xl font-extrabold tracking-tight ${className}`}
    >
      <svg aria-hidden="true" viewBox="0 0 20 20" className="size-8 overflow-hidden rounded-lg">
        <path fill="#1f4bff" d="M0 0H20V20H0Z" />
        <path fill="#ffc531" d="M10 0H20V10A10 10 0 0 1 10 0Z" />
        <path fill="#ff5a3c" d="M0 20V10A10 10 0 0 1 10 20Z" />
        <path fill="#fff" d="M10 10H20A10 10 0 0 1 10 20Z" />
      </svg>
      Docs
    </span>
  );
}
