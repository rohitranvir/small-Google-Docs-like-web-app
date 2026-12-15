const COLORS = [
  "bg-[#ffc531] text-ink",
  "bg-[#ffc7dd] text-ink",
  "bg-[#3ccb9b] text-ink",
  "bg-[#9ccbff] text-ink",
  "bg-cobalt text-white",
];

/** Coloured initial. The colour always stays the same for the same name. */
export function Avatar({ name }: { name: string }) {
  const sum = [...name].reduce((total, char) => total + char.codePointAt(0)!, 0);
  return (
    <span
      aria-hidden="true"
      className={`inline-flex size-9 shrink-0 items-center justify-center rounded-full font-display font-bold uppercase ${COLORS[sum % COLORS.length]}`}
    >
      {[...name][0]}
    </span>
  );
}
