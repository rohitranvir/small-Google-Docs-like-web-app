import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { errorMessage } from "../api/client";
import { AuthLayout } from "../components/AuthLayout";
import { Button, TextField } from "../components/ui";
import { useAuth } from "../context/AuthContext";

export function Signup() {
  const { user, register } = useAuth();
  const location = useLocation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Signing up also logs in.
  if (user) return <Navigate to={location.state?.from ?? "/"} replace />;

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await register(name, email, password);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <AuthLayout title="Create your account">
      <form
        className="mt-6 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <TextField
          label="Name"
          required
          maxLength={150}
          autoComplete="name"
          hint="Shown to people you share documents with."
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <TextField
          label="Email"
          type="email"
          required
          maxLength={150}
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <TextField
          label="Password"
          type="password"
          required
          minLength={8}
          maxLength={128}
          autoComplete="new-password"
          hint="At least 8 characters. Avoid common passwords."
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && (
          <p role="alert" className="font-medium text-red-700">
            {error}
          </p>
        )}
        <Button type="submit" variant="primary" disabled={busy} className="w-full">
          {busy ? "Creating account…" : "Create account"}
        </Button>
      </form>
      <p className="mt-4 text-muted">
        Already have an account?{" "}
        <Link
          to="/login"
          state={location.state}
          className="font-semibold text-cobalt hover:underline"
        >
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
}
