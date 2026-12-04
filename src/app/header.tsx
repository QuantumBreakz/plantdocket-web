import Link from "next/link";
import { LogOut } from "lucide-react";
import type { Me } from "@/server/library";
import { BrandMark } from "@/components/BrandMark";
import { Avatar } from "./tokens";

export function Header({ me, csrfToken }: { me: Me; csrfToken: string }) {
  return (
    <header className="site-header sticky top-0 z-40 border-b border-white/10 bg-ink text-white">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-6">
        <div className="flex items-center gap-4">
          <Link href="/" className="group inline-flex items-center gap-2.5">
            <BrandMark tone="dark" className="h-[18px] w-auto" />
            <span className="font-display text-[17px] font-bold tracking-[-0.03em] text-white">
              Plant<span className="text-brand-light">Docket</span>
            </span>
          </Link>
          <span aria-hidden="true" className="hidden h-4 w-px bg-white/15 md:inline-block" />
          <span className="hidden font-mono text-[10px] uppercase tracking-[0.14em] text-white/40 md:inline">
            Document Control
          </span>
        </div>
        <div className="flex items-center gap-4 text-[13px]">
          <div className="flex items-center gap-2">
            <Avatar name={me.principal.displayName} tone="dark" />
            <span className="hidden text-white/85 sm:inline">{me.principal.displayName}</span>
          </div>
          <span aria-hidden="true" className="h-4 w-px bg-white/15" />
          <form method="post" action="/auth/logout">
            <input type="hidden" name="csrf" value={csrfToken} />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-[2px] px-2 py-1 text-[13px] font-medium text-white/70 transition-colors duration-150 hover:bg-white/10 hover:text-brand-light cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
