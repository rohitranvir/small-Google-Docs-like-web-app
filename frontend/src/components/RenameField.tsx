import { useRef, useState } from "react";
import { api, errorMessage } from "../api/client";
import { trackSave } from "../api/pendingSaves";
import type { DocumentDetail } from "../api/types";
import { useToast } from "../context/ToastContext";

interface Props {
  id: number;
  title: string;
  onRenamed: (updated: DocumentDetail) => void;
  onClose: () => void;
}

/** Inline title input. Enter or clicking away saves; Escape cancels. */
export function RenameField({ id, title, onRenamed, onClose }: Props) {
  const toast = useToast();
  const [value, setValue] = useState(title);
  const finished = useRef(false); // Enter/Escape can be followed by a blur event

  async function save() {
    if (finished.current) return;
    finished.current = true;
    const next = value.trim();
    if (!next) toast("A title can't be empty.", "error");
    if (!next || next === title) return onClose();
    try {
      onRenamed(await trackSave(api.updateDocument(id, { title: next })));
      onClose();
    } catch (e) {
      toast(errorMessage(e), "error");
      finished.current = false; // stay open so the new title isn't lost
    }
  }

  return (
    <input
      autoFocus
      aria-label="Document title"
      maxLength={200}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onFocus={(e) => e.target.select()}
      onBlur={save}
      onKeyDown={(e) => {
        if (e.key === "Enter") void save();
        if (e.key === "Escape") {
          finished.current = true;
          onClose();
        }
      }}
      className="w-full min-w-0 rounded-lg border-2 border-cobalt bg-white px-2 py-1 font-semibold"
    />
  );
}
