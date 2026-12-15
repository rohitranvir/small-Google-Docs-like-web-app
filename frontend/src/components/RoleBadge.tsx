import type { DocumentSummary } from "../api/types";

export function RoleBadge({ document }: { document: DocumentSummary }) {
  const owner = document.role === "owner";
  return (
    <span
      className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${
        owner ? "bg-cobalt/10 text-cobalt-dark" : "bg-sun/40 text-ink"
      }`}
    >
      {owner
        ? "Owner"
        : `Shared by ${document.owner_name} · ${document.role === "editor" ? "Editor" : "Viewer"}`}
    </span>
  );
}
