import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { errorMessage } from "../api/client";
import { AuthLayout } from "../components/AuthLayout";
import { Avatar } from "../components/Avatar";
import { Button, TextField } from "../components/ui";
import { useAuth } from "../context/AuthContext";

// Created by `python manage.py seed_demo`.
const DEMO_PASSWORD = "password123";
const DEMO_ACCOUNTS = [
  { name: "Alice", email: "alice@test.com" },
  { name: "Bob", email: "bob@test.com" },
  { name: "Carol", email: "carol@test.com" },
];

export function Login() {
  const { user, login } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={location.state?.from ?? "/"} replace />;

  async function submit(withEmail: string, withPassword: string) {
    setBusy(true);
    setError(null);
    try {
      await login(withEmail, withPassword);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <AuthLayout title="Log in">
      <form
        className="mt-6 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit(email, password);
        }}
      >
        <TextField
          label="Email"
          type="email"
          required
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <TextField
          label="Password"
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && (
          <p role="alert" className="font-medium text-red-700">
            {error}
          </p>
        )}
        <Button type="submit" variant="primary" disabled={busy} className="w-full">
          {busy ? "Logging in…" : "Log in"}
        </Button>
      </form>
      <p className="mt-4 text-muted">
        New here?{" "}
        <Link
          to="/signup"
          state={location.state}
          className="font-semibold text-cobalt hover:underline"
        >
          Create an account
        </Link>
      </p>

      <section className="mt-8 border-t border-line pt-6">
        <h2 className="font-display text-lg font-bold">Demo accounts</h2>
        <p className="mt-1 text-sm text-muted">
          Pick one to log in. They all use the password{" "}
          <code className="font-semibold text-ink">{DEMO_PASSWORD}</code>.
        </p>
        <div className="mt-3 grid gap-2">
          {DEMO_ACCOUNTS.map((account) => (
            <button
              key={account.email}
              type="button"
              disabled={busy}
              onClick={() => {
                setEmail(account.email);
                setPassword(DEMO_PASSWORD);
                void submit(account.email, DEMO_PASSWORD);
              }}
              className="flex items-center gap-3 rounded-2xl bg-white p-2.5 text-left shadow-sheet transition-colors hover:bg-sun/25 disabled:opacity-60"
            >
              <Avatar name={account.name} />
              <span className="font-semibold">{account.name}</span>
              <span className="ml-auto pr-2 text-sm text-muted">{account.email}</span>
            </button>
          ))}
        </div>
      </section>
    </AuthLayout>
  );
}
