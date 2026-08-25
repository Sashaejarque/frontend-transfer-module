import type { Account } from "contracts-transfers-modules";

function formatBalance(cents: number): string {
  return (cents / 100).toLocaleString("es-AR", { style: "currency", currency: "ARS" });
}

export default function AccountsList({ accounts }: { accounts: Account[] }) {
  return (
    <section>
      <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-slate-400">Cuentas</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {accounts.map((account) => (
          <div key={account.accountId} className="rounded-lg border border-slate-800 bg-slate-900/60 p-4">
            <p className="text-sm text-slate-400">{account.ownerName}</p>
            <p className="mt-1 text-2xl font-semibold">{formatBalance(account.balance)}</p>
            <p className="mt-1 truncate text-xs text-slate-600">{account.accountId}</p>
          </div>
        ))}
        {accounts.length === 0 && <p className="text-sm text-slate-600">Cargando cuentas...</p>}
      </div>
    </section>
  );
}
