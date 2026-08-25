import type { LedgerEntry } from "contracts-transfers-modules";

const STATUS_STYLES: Record<string, string> = {
  DEBITADO: "bg-amber-500/20 text-amber-300",
  LIQUIDADO: "bg-emerald-500/20 text-emerald-300",
  REVERTIDO: "bg-red-500/20 text-red-300",
};

function formatAmount(cents: number): string {
  return (cents / 100).toLocaleString("es-AR", { style: "currency", currency: "ARS" });
}

export default function LedgerFeed({ entries }: { entries: LedgerEntry[] }) {
  return (
    <section>
      <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-slate-400">Actividad reciente</h2>
      <div className="overflow-x-auto rounded-lg border border-slate-800">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-900/80 text-slate-400">
            <tr>
              <th className="px-4 py-2 font-medium">Transferencia</th>
              <th className="px-4 py-2 font-medium">Estado</th>
              <th className="px-4 py-2 font-medium">Monto</th>
              <th className="px-4 py-2 font-medium">Cuándo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {entries.map((entry) => (
              <tr key={`${entry.transferId}-${entry.timestamp}`} className="bg-slate-900/40">
                <td className="px-4 py-2 font-mono text-xs text-slate-400">{entry.transferId}</td>
                <td className="px-4 py-2">
                  <span className={`rounded px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[entry.status] ?? ""}`}>
                    {entry.status}
                  </span>
                </td>
                <td className="px-4 py-2">{formatAmount(entry.amount)}</td>
                <td className="px-4 py-2 text-slate-500">{new Date(entry.timestamp).toLocaleTimeString("es-AR")}</td>
              </tr>
            ))}
            {entries.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-slate-600">
                  Sin movimientos todavía
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
