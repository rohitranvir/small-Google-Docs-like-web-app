import { Plus } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { ApiError, api, errorMessage } from "../api/client";
import type { DocumentSummary } from "../api/types";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { DocumentCard } from "../components/DocumentCard";
import { ImportButton } from "../components/ImportButton";
import { Button, ErrorState, Spinner } from "../components/ui";
import { useToast } from "../context/ToastContext";
import { useLoad } from "../hooks/useLoad";

export function Dashboard() {
  const navigate = useNavigate();
  const toast = useToast();
  const { data, error, setData, reload } = useLoad(api.listDocuments);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<DocumentSummary | null>(null);

  async function createDocument() {
    setCreating(true);
    try {
      const document = await api.createDocument("Untitled document");
      navigate(`/documents/${document.id}`);
    } catch (e) {
      toast(errorMessage(e), "error");
      setCreating(false);
    }
  }

  function handleRenamed(updated: DocumentSummary) {
    const replace = (documents: DocumentSummary[]) =>
      documents.map((document) => (document.id === updated.id ? updated : document));
    setData((list) => list && { owned: replace(list.owned), shared: replace(list.shared) });
    toast("Document renamed.");
  }

  async function deleteDocument({ id, title }: DocumentSummary) {
    try {
      await api.deleteDocument(id);
    } catch (e) {
      // A 404 means it was already deleted, for example in another tab.
      if (!(e instanceof ApiError && e.status === 404)) {
        toast(errorMessage(e), "error");
        return setDeleting(null);
      }
    }
    toast(`Deleted “${title}”.`);
    setData((list) => list && { ...list, owned: list.owned.filter((d) => d.id !== id) });
    setDeleting(null);
  }

  const section = (title: string, documents: DocumentSummary[], emptyText: string) => (
    <section className="mt-10">
      <h2 className="font-display text-xl font-bold">
        {title} <span className="font-normal text-muted">({documents.length})</span>
      </h2>
      {documents.length === 0 ? (
        <p className="mt-3 rounded-2xl border-2 border-dashed border-line px-4 py-10 text-center text-muted">
          {emptyText}
        </p>
      ) : (
        <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {documents.map((document) => (
            <DocumentCard
              key={document.id}
              document={document}
              onRenamed={handleRenamed}
              onDelete={() => setDeleting(document)}
            />
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <h1 className="font-display text-4xl font-extrabold tracking-tight">Documents</h1>
        <div>
          <div className="flex gap-2">
            <Button variant="primary" disabled={creating} onClick={createDocument}>
              <Plus size={16} />
              New document
            </Button>
            <ImportButton
              onImported={(document) => {
                toast(`Imported “${document.title}”.`);
                navigate(`/documents/${document.id}`);
              }}
            />
          </div>
          <p id="import-hint" className="mt-2 text-sm text-muted">
            Supported: .txt, .md, .docx, max 2MB
          </p>
        </div>
      </div>

      {error ? (
        <ErrorState message={errorMessage(error)} onRetry={reload} />
      ) : !data ? (
        <Spinner label="Loading documents…" />
      ) : (
        <>
          {section(
            "Owned by me",
            data.owned,
            "You don't have any documents yet. Create one or import a file to get started.",
          )}
          {section(
            "Shared with me",
            data.shared,
            "Nothing here yet. Documents that other people share with you will appear here.",
          )}
        </>
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete document?"
          message={`“${deleting.title}” will be permanently deleted for you and everyone it's shared with.`}
          confirmLabel="Delete"
          onConfirm={() => deleteDocument(deleting)}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}
