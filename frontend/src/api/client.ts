/**
 * Small fetch wrapper for the Django API.
 *
 * - The session cookie is HttpOnly; the browser sends it for us.
 * - Django also sets a readable `csrftoken` cookie, which must be echoed in the
 *   X-CSRFToken header on writes. It changes at login, so it's read every time.
 * - Every failure is thrown as an ApiError whose message can be shown to users.
 */
import type { DocumentDetail, DocumentList, Share, ShareRole, User } from "./types";

export class ApiError extends Error {
  constructor(
    readonly status: number, // 0 = the server could not be reached
    message: string,
  ) {
    super(message);
  }
}

export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong. Please try again.";
}

// Lets AuthProvider react when the session expires in the middle of something.
let onSessionExpired = () => {};
export function setSessionExpiredHandler(handler: () => void) {
  onSessionExpired = handler;
}

function csrfToken(): string {
  return document.cookie.match(/(?:^|; )csrftoken=([^;]*)/)?.[1] ?? "";
}

/** Body format: {"error": {"code", "message", "details": {field: [messages]}}} */
async function toApiError(response: Response): Promise<ApiError> {
  const body = await response.json().catch(() => null);
  const details = body?.error?.details;
  const firstDetail = details && Object.values(details).flat()[0];
  if (typeof firstDetail === "string") return new ApiError(response.status, firstDetail);
  return new ApiError(
    response.status,
    body?.error?.message ?? `The server returned an error (${response.status}).`,
  );
}

async function request<T>(method: string, path: string, body?: object): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (method !== "GET") headers["X-CSRFToken"] = csrfToken();

  let payload: BodyInit | undefined;
  if (body instanceof FormData) {
    payload = body; // the browser sets the multipart Content-Type itself
  } else if (body) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: payload,
      credentials: "same-origin",
    });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection and try again.");
  }

  if (!response.ok) {
    if (response.status === 401 && !path.startsWith("/auth/")) {
      // Redirecting would throw away unsaved edits, so failed saves stay on the page.
      if (method === "PATCH") {
        throw new ApiError(401, "You've been logged out. Log in again in another tab, then retry.");
      }
      onSessionExpired();
    }
    throw await toApiError(response);
  }
  return response.status === 204 ? (undefined as T) : response.json();
}

export const api = {
  me: () => request<User>("GET", "/auth/me"), // also sets the CSRF cookie
  login: (email: string, password: string) =>
    request<User>("POST", "/auth/login", { email, password }),
  register: (name: string, email: string, password: string) =>
    request<User>("POST", "/auth/register", { name, email, password }),
  logout: () => request<void>("POST", "/auth/logout"),

  listDocuments: () => request<DocumentList>("GET", "/documents/"),
  getDocument: (id: string) =>
    request<DocumentDetail>("GET", `/documents/${encodeURIComponent(id)}/`),
  createDocument: (title: string) => request<DocumentDetail>("POST", "/documents/", { title }),
  updateDocument: (id: number, changes: { title?: string; content?: string }) =>
    request<DocumentDetail>("PATCH", `/documents/${id}/`, changes),
  deleteDocument: (id: number) => request<void>("DELETE", `/documents/${id}/`),
  importDocument: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<DocumentDetail>("POST", "/documents/import/", form);
  },

  // Sharing (owner only)
  listShares: (documentId: number) => request<Share[]>("GET", `/documents/${documentId}/shares/`),
  addShare: (documentId: number, email: string, role: ShareRole) =>
    request<Share>("POST", `/documents/${documentId}/shares/`, { email, role }),
  updateShare: (documentId: number, shareId: number, role: ShareRole) =>
    request<Share>("PATCH", `/documents/${documentId}/shares/${shareId}/`, { role }),
  removeShare: (documentId: number, shareId: number) =>
    request<void>("DELETE", `/documents/${documentId}/shares/${shareId}/`),
};
