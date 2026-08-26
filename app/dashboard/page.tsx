"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Account, LedgerEntry } from "contracts-transfers-modules";
import { fetchAccounts, fetchLedger, UnauthenticatedError } from "@/lib/api";
import { clearSession, getSession } from "@/lib/session";
import AccountsList from "@/components/AccountsList";
import TransferForm from "@/components/TransferForm";
import LedgerFeed from "@/components/LedgerFeed";
const POLL_INTERVAL_MS = 3_000;
export default function DashboardPage() {
  const router = useRouter(); const [accounts, setAccounts] = useState<Account[]>([]); const [ledger, setLedger] = useState<LedgerEntry[]>([]); const [email, setEmail] = useState<string | null>(null); const [loadError, setLoadError] = useState<string | null>(null);
  const refresh = useCallback(async () => { const session = getSession(); if (!session) { router.push("/"); return; } try { const [accountsData, ledgerData] = await Promise.all([fetchAccounts(), fetchLedger()]); setEmail(session.email); setAccounts(accountsData); setLedger(ledgerData); setLoadError(null); } catch (err) { if (err instanceof UnauthenticatedError) { router.push("/"); return; } setLoadError(err instanceof Error ? err.message : "Error al cargar datos"); } }, [router]);
  useEffect(() => { // Polling intencional para mantener saldos y actividad sincronizados.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh(); const interval = setInterval(refresh, POLL_INTERVAL_MS); return () => clearInterval(interval); }, [refresh]);
  function handleLogout() { clearSession(); router.push("/"); }
  return <main className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col gap-8 px-5 py-5 sm:px-8 lg:flex-row lg:gap-10 lg:px-10"><aside className="flex shrink-0 flex-row items-center justify-between lg:w-48 lg:flex-col lg:items-stretch lg:py-2"><div className="flex items-center gap-3"><div className="flex size-9 items-center justify-center rounded-xl bg-primary font-bold text-primary-foreground">N</div><span className="font-semibold tracking-tight">nexo</span></div><nav aria-label="Navegación principal" className="hidden flex-col gap-2 lg:flex"><a className="rounded-xl bg-surface-raised px-4 py-3 text-sm font-medium text-primary" href="#resumen">Resumen</a><a className="rounded-xl px-4 py-3 text-sm text-muted transition hover:bg-surface" href="#actividad">Actividad</a></nav><div className="flex items-center gap-3 lg:flex-col lg:items-stretch"><div className="hidden text-left lg:block"><p className="truncate text-sm font-medium">{email ?? "Cargando..."}</p><p className="text-xs text-success">● Conectado</p></div><button onClick={handleLogout} className="text-sm text-muted transition hover:text-foreground">Salir</button></div></aside><div className="min-w-0 flex-1"><header className="mb-8 flex items-end justify-between"><div><p className="font-mono text-xs uppercase tracking-[0.2em] text-muted">Panel de control</p><h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Hola, {email?.split("@")[0] ?? "ahí"}</h1></div><div className="hidden text-right sm:block"><p className="text-xs text-muted">Última sincronización</p><p className="mt-1 text-sm">Ahora · Automática</p></div></header>{loadError && <p role="alert" className="mb-6 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{loadError}</p>}<div id="resumen" className="flex flex-col gap-8"><AccountsList accounts={accounts} /><TransferForm accounts={accounts} onTransferCreated={refresh} /><div id="actividad"><LedgerFeed entries={ledger} /></div></div></div></main>;
}
