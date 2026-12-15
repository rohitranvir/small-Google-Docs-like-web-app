export type Role = "owner" | "editor" | "viewer";

export interface User {
  id: number;
  email: string;
  name: string;
}

export interface DocumentSummary {
  id: number;
  title: string;
  updated_at: string;
  owner_name: string;
  role: Role; // the current user's role
}

export interface DocumentDetail extends DocumentSummary {
  content: string; // HTML, sanitized by the server
  created_at: string;
}

export type ShareRole = Exclude<Role, "owner">;

export interface Share {
  id: number;
  email: string;
  name: string;
  role: ShareRole;
}

export interface DocumentList {
  owned: DocumentSummary[];
  shared: DocumentSummary[];
}
