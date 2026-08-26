"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { clearSession } from "@/lib/session";

function navLinkClass(active: boolean): string {
  return `rounded-xl px-4 py-3 text-sm font-medium transition ${active ? "bg-surface-raised text-primary" : "text-muted hover:bg-surface"}`;
}

export default function DashboardSidebar({ email }: { email: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const onArquitectura = pathname === "/dashboard/arquitectura";

  function handleLogout() {
    clearSession();
    router.push("/");
  }

  return (
    <aside className="flex shrink-0 flex-row items-center justify-between lg:sticky lg:top-8 lg:h-[calc(100vh-4rem)] lg:w-48 lg:flex-col lg:items-stretch lg:justify-start lg:gap-6 lg:py-2">
      <div className="flex items-center gap-3">
        <div className="flex size-9 items-center justify-center rounded-xl bg-primary font-bold text-primary-foreground">N</div>
        <span className="font-semibold tracking-tight">nexo</span>
      </div>
      <nav aria-label="Navegación principal" className="hidden flex-col gap-2 lg:flex">
        <Link className={navLinkClass(!onArquitectura)} href="/dashboard#resumen">
          Resumen
        </Link>
        <Link className={navLinkClass(false)} href="/dashboard#actividad">
          Actividad
        </Link>
        <Link className={navLinkClass(onArquitectura)} href="/dashboard/arquitectura">
          Arquitectura
        </Link>
      </nav>
      <div className="flex items-center gap-3 lg:mt-auto lg:flex-col lg:items-stretch">
        <div className="hidden text-left lg:block">
          <p className="truncate text-sm font-medium">{email ?? <span className="inline-block h-4 w-24 animate-pulse rounded bg-surface-raised" />}</p>
          <p className="text-xs text-success">● Conectado</p>
        </div>
        <button onClick={handleLogout} className="text-sm text-muted transition hover:text-foreground">
          Salir
        </button>
      </div>
    </aside>
  );
}
