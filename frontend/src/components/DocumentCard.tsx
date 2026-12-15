import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import type { DocumentSummary } from "../api/types";
import { Cover } from "./Cover";
import { RenameField } from "./RenameField";
import { RoleBadge } from "./RoleBadge";
import { IconButton } from "./ui";

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

interface Props {
  document: DocumentSummary;
  onRenamed: (updated: DocumentSummary) => void;
  onDelete: () => void;
}

export function DocumentCard({ document, onRenamed, onDelete }: Props) {
  const [renaming, setRenaming] = useState(false);
  return (
    <li className="group relative flex flex-col overflow-hidden rounded-3xl bg-white shadow-sheet transition-transform focus-within:ring-3 focus-within:ring-cobalt motion-safe:hover:-translate-y-1">
      <Cover seed={document.id} cols={6} rows={2} className="h-28 w-full" />
      <div className="flex flex-1 flex-col p-5">
        {renaming ? (
          <RenameField
            id={document.id}
            title={document.title}
            onRenamed={onRenamed}
            onClose={() => setRenaming(false)}
          />
        ) : (
          // The ::after layer makes the whole card clickable.
          <Link
            to={`/documents/${document.id}`}
            className="line-clamp-2 font-display text-xl leading-snug font-bold break-words outline-none group-hover:text-cobalt after:absolute after:inset-0"
          >
            {document.title}
          </Link>
        )}
        <div className="mt-3">
          <RoleBadge document={document} />
        </div>
        <div className="mt-auto flex min-h-13 items-end justify-between gap-2 pt-4">
          <span className="text-sm text-muted">
            Updated {dateFormat.format(new Date(document.updated_at))}
          </span>
          {/* Above the card-wide link. */}
          <span className="relative z-1 -mr-2 -mb-2 flex shrink-0">
            {document.role !== "viewer" && !renaming && (
              <IconButton label={`Rename ${document.title}`} onClick={() => setRenaming(true)}>
                <Pencil size={18} />
              </IconButton>
            )}
            {document.role === "owner" && (
              <IconButton label={`Delete ${document.title}`} onClick={onDelete}>
                <Trash2 size={18} />
              </IconButton>
            )}
          </span>
        </div>
      </div>
    </li>
  );
}
