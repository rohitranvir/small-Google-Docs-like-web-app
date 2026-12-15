import { Link, Outlet } from "react-router";
import { errorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { Avatar } from "./Avatar";
import { Brand } from "./Brand";
import { Button } from "./ui";

export function Layout() {
  const { user, logout } = useAuth();
  const toast = useToast();
  return (
    <>
      <header className="mx-auto flex max-w-6xl items-center gap-3 px-4 pt-5 sm:px-6">
        <Link to="/" className="rounded-lg">
          <Brand />
        </Link>
        {user && (
          <span className="ml-auto flex min-w-0 items-center gap-2.5" title={user.email}>
            <Avatar name={user.name} />
            <span className="hidden truncate font-semibold sm:block">{user.name}</span>
          </span>
        )}
        <Button onClick={() => logout().catch((e) => toast(errorMessage(e), "error"))}>
          Log out
        </Button>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <Outlet />
      </main>
    </>
  );
}
