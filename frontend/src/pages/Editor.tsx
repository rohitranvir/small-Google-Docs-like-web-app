import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { ArrowLeft, UserPlus } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { ApiError, api, errorMessage } from "../api/client";
import type { DocumentDetail } from "../api/types";
import { Cover } from "../components/Cover";
import { RoleBadge } from "../components/RoleBadge";
import { ShareDialog } from "../components/ShareDialog";
import { Toolbar } from "../components/Toolbar";
import { Button, ErrorState, Spinner } from "../components/ui";
import { useToast } from "../context/ToastContext";
import { useAutosave, type SaveStatus } from "../hooks/useAutosave";
import { useLoad } from "../hooks/useLoad";

// StarterKit v3 already includes Underline, so it isn't added separately.
// Only formatting that the server's sanitizer keeps (backend/documents/sanitize.py).
const EXTENSIONS = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    blockquote: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    link: false,
    strike: false,
    trailingNode: false,
  }),
];

export function Editor() {
  const { id = "" } = useParams();
  const { data, error, reload } = useLoad(useCallback(() => api.getDocument(id), [id]));

  return (
    <>
      <Link to="/" className="inline-flex items-center gap-1 font-medium text-cobalt hover:underline">
        <ArrowLeft size={16} />
        All documents
      </Link>
      {error instanceof ApiError && error.status === 404 ? (
        <ErrorState message="This document doesn't exist, or you don't have access to it." />
      ) : error ? (
        <ErrorState message={errorMessage(error)} onRetry={reload} />
      ) : !data ? (
        <Spinner label="Opening document…" />
      ) : (
        <DocumentEditor key={data.id} initial={data} />
      )}
    </>
  );
}

function DocumentEditor({ initial }: { initial: DocumentDetail }) {
  const toast = useToast();
  const [title, setTitle] = useState(initial.title);
  const [sharing, setSharing] = useState(false);
  const canEdit = initial.role !== "viewer";

  const { status, schedule, flush } = useAutosave(
    async (changes: { title?: string; content?: string }) => {
      try {
        await api.updateDocument(initial.id, changes);
      } catch (e) {
        // The reason; the indicator next to the title offers a retry.
        toast(`Couldn't save your changes. ${errorMessage(e)}`, "error");
        throw e;
      }
    },
  );

  const editor = useEditor({
    extensions: EXTENSIONS,
    content: initial.content,
    parseOptions: { preserveWhitespace: true }, // keep repeated spaces
    editable: canEdit,
    editorProps: { attributes: { "aria-label": "Document content" } },
    onUpdate: ({ editor }) => schedule({ content: editor.getHTML() }),
  });

  function changeTitle(value: string) {
    setTitle(value);
    if (value.trim()) schedule({ title: value.trim() }); // the server rejects empty titles
  }

  return (
    <>
      <div className="mt-4 flex items-center gap-3">
        {canEdit ? (
          <TitleInput
            value={title}
            onChange={changeTitle}
            onEnter={() => editor.commands.focus("start")}
          />
        ) : (
          <h1 className="min-w-0 flex-1 font-display text-3xl font-extrabold tracking-tight break-words">{title}</h1>
        )}
        {initial.role === "owner" && (
          <Button variant="primary" onClick={() => setSharing(true)}>
            <UserPlus size={16} />
            Share
          </Button>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted">
        <RoleBadge document={initial} />
        {canEdit ? (
          <SaveIndicator status={status} onRetry={flush} />
        ) : (
          <span>You can read this document but not change it.</span>
        )}
      </div>

      {canEdit && <Toolbar editor={editor} />}
      <div className="mt-5 overflow-hidden rounded-3xl bg-white shadow-sheet">
        <Cover seed={initial.id} cols={16} rows={1} className="h-12 w-full sm:h-14" />
        <EditorContent editor={editor} className="px-5 py-8 sm:px-16 sm:py-12" />
      </div>

      {sharing && (
        <ShareDialog documentId={initial.id} title={title} onClose={() => setSharing(false)} />
      )}
    </>
  );
}

interface TitleInputProps {
  value: string;
  onChange: (value: string) => void;
  onEnter: () => void;
}

/** Looks like a heading, works like a text field. An empty title is undone on blur. */
function TitleInput({ value, onChange, onEnter }: TitleInputProps) {
  const original = useRef(value);
  return (
    <input
      aria-label="Document title"
      maxLength={200}
      value={value}
      onFocus={() => (original.current = value)}
      onChange={(e) => onChange(e.target.value)}
      onBlur={() => !value.trim() && onChange(original.current)}
      onKeyDown={(e) => e.key === "Enter" && onEnter()}
      className="-ml-2 min-w-0 flex-1 truncate rounded-xl border-2 border-transparent px-2 py-1 font-display text-3xl font-extrabold tracking-tight hover:border-line focus:border-cobalt focus:bg-white focus:outline-none"
    />
  );
}

function SaveIndicator({ status, onRetry }: { status: SaveStatus; onRetry: () => void }) {
  return (
    <span role="status" className={status === "error" ? "text-red-700" : ""}>
      {status === "saving" && "Saving..."}
      {status === "saved" && "Saved"}
      {status === "error" && (
        <>
          Failed to save,{" "}
          <button type="button" className="font-medium underline" onClick={onRetry}>
            retry
          </button>
        </>
      )}
    </span>
  );
}
