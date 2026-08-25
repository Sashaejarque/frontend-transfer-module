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
  const router = useRouter();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [email, setEmail] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const session = getSession();
    if (!session) {
      router.push("/");
      return;
    }
    try {
      const [accountsData, ledgerData] = await Promise.all([fetchAccounts(), fetchLedger()]);
      setEmail(session.email);
      setAccounts(accountsData);
      setLedger(ledgerData);
      setLoadError(null);
    } catch (err) {
      if (err instanceof UnauthenticatedError) {
        router.push("/");
        return;
      }
      setLoadError(err instanceof Error ? err.message : "Error al cargar datos");
    }
  }, [router]);

  useEffect(() => {
    // Polling intencional (ADR-009) -- setState real ocurre después del await dentro de refresh(),
    // no sincrónico; la regla no distingue eso de un cascading render accidental.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
    const interval = setInterval(refresh, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [refresh]);

  function handleLogout() {
    clearSession();
    router.push("/");
  }

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-6 py-10">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Backoffice de transferencias</h1>
          {email && <p className="text-sm text-slate-400">{email}</p>}
        </div>
        <button onClick={handleLogout} className="text-sm text-slate-400 transition hover:text-slate-200">
          Cerrar sesión
        </button>
      </header>

      {loadError && <p className="text-sm text-red-400">{loadError}</p>}

      <AccountsList accounts={accounts} />
      <TransferForm accounts={accounts} onTransferCreated={refresh} />
      <LedgerFeed entries={ledger} />
    </main>
  );
}
