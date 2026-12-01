import Link from "next/link";
import type { Me } from "@/server/library";

export function Header({ me, csrfToken }: { me: Me; csrfToken: string }) {
  return (
    <header className="flex items-center justify-between border-b border-border px-6 py-3">
      <Link href="/" className="font-semibold">
        PlantDocket
      </Link>
      <div className="flex items-center gap-4 text-sm">
        <span className="text-muted">{me.principal.displayName}</span>
        <form method="post" action="/auth/logout">
          <input type="hidden" name="csrf" value={csrfToken} />
          <button type="submit" className="underline">
            Sign out
          </button>
        </form>
      </div>
    </header>
  );
}
