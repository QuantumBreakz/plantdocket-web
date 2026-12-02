import { redirect } from "next/navigation";
import { getSession } from "@/server/session";

const MESSAGES: Record<string, string> = {
  invalid: "Invalid credentials or too many attempts. Try again later or ask your site administrator.",
  throttled: "Too many sign-in attempts from this device. Wait a minute and try again.",
  unavailable: "Sign-in is temporarily unavailable. Try again shortly.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getSession()) redirect("/");
  const error = (await searchParams).error;
  const message = typeof error === "string" ? MESSAGES[error] : undefined;

  return (
    <main className="mx-auto mt-24 w-full max-w-sm px-4">
      <h1 className="text-2xl font-semibold">PlantDocket</h1>
      <p className="mt-1 text-sm text-muted">Employee workspace</p>
      {message && (
        <p role="alert" className="mt-6 rounded border border-red-400 px-3 py-2 text-sm">
          {message}
        </p>
      )}
      <form method="post" action="/auth/login" className="mt-6 flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-sm">
          Email
          <input name="email" type="email" autoComplete="username" required className="rounded border border-border bg-transparent px-3 py-2" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Password
          <input name="password" type="password" autoComplete="current-password" required className="rounded border border-border bg-transparent px-3 py-2" />
        </label>
        <button type="submit" className="rounded bg-accent px-4 py-2 font-medium text-white">
          Sign in
        </button>
      </form>
    </main>
  );
}
