import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, api } from "../api/client";
import type { Role } from "../api/types";
import { DocumentCard } from "./DocumentCard";

const updateDocument = vi.spyOn(api, "updateDocument");

afterEach(() => {
  cleanup();
  updateDocument.mockReset();
});

const makeDocument = (role: Role) => ({
  id: 7,
  title: "Plan",
  updated_at: "2026-01-02T03:04:05Z",
  owner_name: "Alice",
  role,
});

function renderCard(role: Role) {
  const onRenamed = vi.fn();
  const onDelete = vi.fn();
  render(
    <MemoryRouter>
      <DocumentCard document={makeDocument(role)} onRenamed={onRenamed} onDelete={onDelete} />
    </MemoryRouter>,
  );
  return { onRenamed, onDelete, user: userEvent.setup() };
}

describe("DocumentCard", () => {
  it.each([
    { role: "owner", badge: "Owner", canRename: true, canDelete: true },
    { role: "editor", badge: "Shared by Alice · Editor", canRename: true, canDelete: false },
    { role: "viewer", badge: "Shared by Alice · Viewer", canRename: false, canDelete: false },
  ] as const)("shows the right badge and actions to the $role", (expected) => {
    renderCard(expected.role);
    expect(screen.queryByText(expected.badge)).not.toBeNull();
    expect(screen.queryByRole("button", { name: "Rename Plan" }) !== null).toBe(expected.canRename);
    expect(screen.queryByRole("button", { name: "Delete Plan" }) !== null).toBe(expected.canDelete);
  });

  it("saves a trimmed title on Enter, exactly once", async () => {
    const updated = { ...makeDocument("owner"), title: "New", content: "", created_at: "" };
    updateDocument.mockResolvedValue(updated);
    const { user, onRenamed } = renderCard("owner");

    await user.click(screen.getByRole("button", { name: "Rename Plan" }));
    await user.clear(screen.getByRole("textbox"));
    await user.keyboard("  New {Enter}");

    expect(updateDocument.mock.calls).toEqual([[7, { title: "New" }]]);
    expect(onRenamed).toHaveBeenCalledWith(updated);
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("does not save when Escape is pressed", async () => {
    const { user } = renderCard("owner");
    await user.click(screen.getByRole("button", { name: "Rename Plan" }));
    await user.keyboard("Oops{Escape}");

    expect(updateDocument).not.toHaveBeenCalled();
    expect(screen.queryByRole("link", { name: "Plan" })).not.toBeNull();
  });

  it("keeps the typed title if saving fails", async () => {
    updateDocument.mockRejectedValue(new ApiError(0, "offline"));
    const { user, onRenamed } = renderCard("owner");
    await user.click(screen.getByRole("button", { name: "Rename Plan" }));
    await user.keyboard("New{Enter}");

    expect(screen.getByRole<HTMLInputElement>("textbox").value).toBe("New");
    expect(onRenamed).not.toHaveBeenCalled();
  });
});
