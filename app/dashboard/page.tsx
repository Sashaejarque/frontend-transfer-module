"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Account, LedgerEntry } from "contracts-transfers-modules";
import { fetchAccounts, fetchLedger, UnauthenticatedError } from "@/lib/api";
import { getSession } from "@/lib/session";
import AccountsList from "@/components/AccountsList";
import TransferForm from "@/components/TransferForm";
import LedgerFeed from "@/components/LedgerFeed";
import DashboardSidebar from "@/components/DashboardSidebar";
const POLL_INTERVAL_MS = 3_000;
export default function DashboardPage() {
  const router = useRouter(); const [accounts, setAccounts] = useState<Account[]>([]); const [ledger, setLedger] = useState<LedgerEntry[]>([]); const [email, setEmail] = useState<string | null>(null); const [loadError, setLoadError] = useState<string | null>(null); const [hasLoaded, setHasLoaded] = useState(false);
  const refresh = useCallback(async () => { const session = getSession(); if (!session) { router.push("/"); return; } try { const [accountsData, ledgerData] = await Promise.all([fetchAccounts(), fetchLedger()]); setEmail(session.email); setAccounts(accountsData); setLedger(ledgerData); setLoadError(null); } catch (err) { if (err instanceof UnauthenticatedError) { router.push("/"); return; } setLoadError(err instanceof Error ? err.message : "Error al cargar datos"); } finally { setHasLoaded(true); } }, [router]);
  useEffect(() => { // Polling intencional para mantener saldos y actividad sincronizados.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh(); const interval = setInterval(refresh, POLL_INTERVAL_MS); return () => clearInterval(interval); }, [refresh]);
  return <main className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col gap-8 px-5 py-5 sm:px-8 lg:flex-row lg:gap-10 lg:px-10"><DashboardSidebar email={email} /><div className="min-w-0 flex-1"><header className="mb-8 flex items-end justify-between"><div><p className="font-mono text-xs uppercase tracking-[0.2em] text-muted">Panel de control</p><h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Hola, {email?.split("@")[0] ?? "ahí"}</h1></div><div className="hidden text-right sm:block"><p className="text-xs text-muted">Última sincronización</p><p className="mt-1 text-sm">Ahora · Automática</p></div></header>{loadError && <p role="alert" className="mb-6 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{loadError}</p>}<div id="resumen" className="flex flex-col gap-8"><AccountsList accounts={accounts} loading={!hasLoaded} /><TransferForm accounts={accounts} onTransferCreated={refresh} /><div id="actividad"><LedgerFeed entries={ledger} loading={!hasLoaded} /></div></div></div></main>;
}
