"use client";

import { useState } from "react";
import type { LedgerEntry } from "contracts-transfers-modules";
import { fetchReceiptUrl, ReceiptNotReadyError, UnauthenticatedError } from "@/lib/api";

const STATUS_STYLES: Record<string, string> = { DEBITADO: "text-warning", LIQUIDADO: "text-success", REVERTIDO: "text-danger" };

function formatAmount(cents: number): string {
  return (cents / 100).toLocaleString("es-AR", { style: "currency", currency: "ARS" });
}

function LedgerRowSkeleton() {
  return (
    <div className="flex animate-pulse items-center justify-between gap-3 border-b border-line px-5 py-4 last:border-0">
      <div className="flex items-center gap-3">
        <span className="size-8 rounded-full bg-surface-raised" />
        <div>
          <div className="h-3 w-32 rounded-full bg-surface-raised" />
          <div className="mt-2 h-3 w-16 rounded-full bg-surface-raised" />
        </div>
      </div>
      <div className="h-3 w-14 rounded-full bg-surface-raised" />
    </div>
  );
}

function DownloadIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4">
      <path d="M12 3v12" />
      <path d="M7 10l5 5 5-5" />
      <path d="M5 21h14" />
    </svg>
  );
}

function ReceiptButton({ transferId }: { transferId: string }) {
  const [state, setState] = useState<"idle" | "loading" | "notReady" | "error">("idle");

  async function handleClick() {
    // Se abre la pestaña vacía de forma síncrona (todavía cuenta como gesto directo del
    // usuario) y recién después se navega a la presigned URL una vez que llega — si se
    // abriera después del await, el navegador la bloquea como popup. Sin noopener: con
    // noopener, window.open() siempre devuelve null y no hay forma de navegarla después.
    const receiptTab = window.open("", "_blank");
    setState("loading");
    try {
      const url = await fetchReceiptUrl(transferId);
      if (receiptTab) receiptTab.location.href = url;
      setState("idle");
    } catch (err) {
      receiptTab?.close();
      if (err instanceof UnauthenticatedError) return;
      setState(err instanceof ReceiptNotReadyError ? "notReady" : "error");
    }
  }

  if (state === "notReady") return <p className="text-xs text-muted">Generándose, probá en unos segundos</p>;
  if (state === "error") return <p className="text-xs text-danger">No se pudo obtener el comprobante</p>;

  return (
    <button
      onClick={handleClick}
      disabled={state === "loading"}
      title="Descargar comprobante"
      aria-label="Descargar comprobante"
      className="flex size-8 items-center justify-center rounded-full border border-line text-muted transition hover:border-primary/50 hover:text-primary disabled:opacity-50"
    >
      {state === "loading" ? <span className="size-3 animate-pulse rounded-full bg-current" /> : <DownloadIcon />}
    </button>
  );
}

export default function LedgerFeed({ entries, loading }: { entries: LedgerEntry[]; loading: boolean }) {
  return (
    <section>
      <div className="mb-4">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted">Trazabilidad</p>
        <h2 className="mt-1 text-xl font-semibold">Actividad reciente</h2>
      </div>
      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => <LedgerRowSkeleton key={i} />)
        ) : (
          <>
            {entries.map((entry) => (
              <div
                key={`${entry.transferId}-${entry.timestamp}`}
                className="flex flex-col gap-2 border-b border-line px-5 py-4 last:border-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3">
                  <span className="flex size-8 items-center justify-center rounded-full bg-surface-raised text-xs">↗</span>
                  <div>
                    <p className="font-mono text-xs text-foreground">{entry.transferId}</p>
                    <p className={`mt-1 text-xs font-medium ${STATUS_STYLES[entry.status] ?? "text-muted"}`}>{entry.status}</p>
                  </div>
                </div>
                <div className="flex items-center gap-5 sm:text-right">
                  <p className="font-medium">{formatAmount(entry.amount)}</p>
                  <p className="text-xs text-muted">{new Date(entry.timestamp).toLocaleTimeString("es-AR")}</p>
                  {entry.status === "LIQUIDADO" && <ReceiptButton transferId={entry.transferId} />}
                </div>
              </div>
            ))}
            {entries.length === 0 && <p className="px-5 py-8 text-center text-sm text-muted">Sin movimientos todavía</p>}
          </>
        )}
      </div>
    </section>
  );
}
