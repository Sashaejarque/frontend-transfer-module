"use client";

import { useState } from "react";
import type { Account } from "contracts-transfers-modules";
import { createTransfer } from "@/lib/api";

function generateTransferId(): string {
  return `tr-${crypto.randomUUID()}`;
}

export default function TransferForm({
  accounts,
  onTransferCreated,
}: {
  accounts: Account[];
  onTransferCreated: () => void;
}) {
  const [fromAccountId, setFromAccountId] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [amount, setAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (fromAccountId === toAccountId) {
      setError("La cuenta origen y destino no pueden ser la misma");
      return;
    }
    const amountCents = Math.round(Number(amount) * 100);
    if (!amountCents || amountCents <= 0) {
      setError("Ingresá un monto válido");
      return;
    }

    setSubmitting(true);
    try {
      const response = await createTransfer({
        transferId: generateTransferId(),
        fromAccountId,
        toAccountId,
        amount: amountCents,
      });
      setSuccess(`Transferencia aceptada (${response.status}) — se va a liquidar en unos segundos`);
      setAmount("");
      onTransferCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear la transferencia");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section>
      <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-slate-400">Nueva transferencia</h2>
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-3 rounded-lg border border-slate-800 bg-slate-900/60 p-4 sm:flex-row sm:items-end"
      >
        <label className="flex flex-1 flex-col gap-1 text-sm text-slate-300">
          Origen
          <select
            value={fromAccountId}
            onChange={(e) => setFromAccountId(e.target.value)}
            required
            className="rounded-md border border-slate-700 bg-slate-800 px-3 py-2 text-slate-100"
          >
            <option value="" disabled>
              Elegir cuenta
            </option>
            {accounts.map((a) => (
              <option key={a.accountId} value={a.accountId}>
                {a.ownerName}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-1 flex-col gap-1 text-sm text-slate-300">
          Destino
          <select
            value={toAccountId}
            onChange={(e) => setToAccountId(e.target.value)}
            required
            className="rounded-md border border-slate-700 bg-slate-800 px-3 py-2 text-slate-100"
          >
            <option value="" disabled>
              Elegir cuenta
            </option>
            {accounts.map((a) => (
              <option key={a.accountId} value={a.accountId}>
                {a.ownerName}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm text-slate-300">
          Monto (ARS)
          <input
            type="number"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
            className="w-32 rounded-md border border-slate-700 bg-slate-800 px-3 py-2 text-slate-100"
          />
        </label>
        <button
          type="submit"
          disabled={submitting}
          className="rounded-md bg-slate-100 px-4 py-2 font-medium text-slate-900 transition hover:bg-white disabled:opacity-50"
        >
          {submitting ? "Enviando..." : "Transferir"}
        </button>
      </form>
      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
      {success && <p className="mt-2 text-sm text-emerald-400">{success}</p>}
    </section>
  );
}
