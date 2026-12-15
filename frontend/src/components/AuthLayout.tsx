import type { ReactNode } from "react";
import { Brand } from "./Brand";
import { Cover } from "./Cover";

/** Login and sign-up: pattern on one side, form on the other. */
export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-2">
      <div className="h-24 lg:sticky lg:top-0 lg:h-screen">
        <Cover seed={17} cols={6} rows={7} className="size-full" />
      </div>
      <main className="mx-auto w-full max-w-md px-5 py-10 lg:self-center">
        <Brand />
        <h1 className="mt-8 font-display text-4xl font-extrabold tracking-tight">{title}</h1>
        {children}
      </main>
    </div>
  );
}
