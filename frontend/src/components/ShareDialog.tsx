import { useCallback, useState } from "react";
import { api, errorMessage } from "../api/client";
import type { Share, ShareRole } from "../api/types";
import { useLoad } from "../hooks/useLoad";
import { Modal } from "./Modal";
import { Button, ErrorState, Spinner } from "./ui";

const FIELD = "rounded-xl border border-line-strong bg-white px-3 py-2";

function RoleSelect({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: ShareRole;
  disabled: boolean;
  onChange: (role: ShareRole) => void;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value as ShareRole)}
      className={FIELD}
    >
      <option value="editor">Editor</option>
      <option value="viewer">Viewer</option>
    </select>
  );
}

/** Owner only: add people, change their role or remove them. */
export function ShareDialog({
  documentId,
  title,
  onClose,
}: {
  documentId: number;
  title: string;
  onClose: () => void;
}) {
  const {
    data: shares,
    error: loadError,
    setData: setShares,
    reload,
  } = useLoad(useCallback(() => api.listShares(documentId), [documentId]));
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ShareRole>("editor");
  const [busy, setBusy] = useState(false);
  // Shown inside the dialog, because toasts would be hidden behind it.
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const add = () =>
    run(async () => {
      const share = await api.addShare(documentId, email.trim(), role);
      setShares((list) => list && [...list, share]);
      setEmail("");
    });

  const changeRole = (share: Share, newRole: ShareRole) =>
    run(async () => {
      const updated = await api.updateShare(documentId, share.id, newRole);
      setShares((list) => list && list.map((s) => (s.id === updated.id ? updated : s)));
    });

  const remove = (share: Share) =>
    run(async () => {
      await api.removeShare(documentId, share.id);
      setShares((list) => list && list.filter((s) => s.id !== share.id));
    });

  return (
    <Modal title={`Share “${title}”`} onClose={onClose}>
      <form
        className="mt-4 flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void add();
        }}
      >
        <input
          type="email"
          required
          aria-label="Email address"
          placeholder="Email, e.g. bob@test.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={`min-w-48 flex-1 ${FIELD}`}
        />
        <RoleSelect label="Role" value={role} disabled={busy} onChange={setRole} />
        <Button type="submit" variant="primary" disabled={busy || !shares}>
          Share
        </Button>
      </form>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <h3 className="mt-6 font-semibold">People with access</h3>
      {loadError ? (
        <ErrorState message={errorMessage(loadError)} onRetry={reload} />
      ) : !shares ? (
        <Spinner label="Loading…" />
      ) : shares.length === 0 ? (
        <p className="mt-2 text-sm text-muted">Only you can open this document.</p>
      ) : (
        <ul className="mt-2 max-h-64 divide-y divide-line overflow-y-auto">
          {shares.map((share) => (
            <li key={share.id} className="flex flex-wrap items-center gap-2 py-2">
              <div className="min-w-32 flex-1 text-sm">
                <div className="truncate font-medium">{share.name}</div>
                <div className="truncate text-muted">{share.email}</div>
              </div>
              <RoleSelect
                label={`Role for ${share.name}`}
                value={share.role}
                disabled={busy}
                onChange={(newRole) => changeRole(share, newRole)}
              />
              <Button
                disabled={busy}
                aria-label={`Remove ${share.name}`}
                onClick={() => remove(share)}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6 flex justify-end">
        <Button onClick={onClose}>Done</Button>
      </div>
    </Modal>
  );
}
