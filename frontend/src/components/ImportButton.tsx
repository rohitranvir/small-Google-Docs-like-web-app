import { Upload } from "lucide-react";
import { useRef, useState } from "react";
import { api, errorMessage } from "../api/client";
import type { DocumentDetail } from "../api/types";
import { useToast } from "../context/ToastContext";
import { Button } from "./ui";

const EXTENSIONS = [".txt", ".md", ".docx"];
const MAX_BYTES = 2 * 1024 * 1024;

/** Quick checks for fast feedback. The server checks everything again. */
function findProblem(file: File): string | null {
  if (!EXTENSIONS.some((extension) => file.name.toLowerCase().endsWith(extension)))
    return "Unsupported file type. Please choose a .txt, .md or .docx file.";
  if (file.size > MAX_BYTES) return "This file is too large. The maximum size is 2 MB.";
  return null;
}

export function ImportButton({ onImported }: { onImported: (document: DocumentDetail) => void }) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function upload(file: File) {
    const problem = findProblem(file);
    if (problem) return toast(problem, "error");
    setBusy(true);
    try {
      onImported(await api.importDocument(file));
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        hidden
        accept={EXTENSIONS.join(",")}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ""; // so choosing the same file again still fires
          if (file) void upload(file);
        }}
      />
      <Button disabled={busy} aria-describedby="import-hint" onClick={() => input.current?.click()}>
        <Upload size={16} />
        {busy ? "Importing…" : "Import file"}
      </Button>
    </>
  );
}
