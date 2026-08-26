import type { Account } from "contracts-transfers-modules";

function formatBalance(cents: number): string {
  return (cents / 100).toLocaleString("es-AR", { style: "currency", currency: "ARS" });
}

function AccountSkeleton() {
  return (
    <div className="animate-pulse rounded-2xl border border-line bg-surface p-5">
      <div className="flex items-start justify-between">
        <div className="h-3 w-20 rounded-full bg-surface-raised" />
        <div className="h-3 w-8 rounded-full bg-surface-raised" />
      </div>
      <div className="mt-8 h-7 w-28 rounded-full bg-surface-raised" />
      <div className="mt-3 h-3 w-full rounded-full bg-surface-raised" />
    </div>
  );
}

export default function AccountsList({ accounts, loading }: { accounts: Account[]; loading: boolean }) {
  return (
    <section>
      <div className="mb-4 flex items-end justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted">Tus cuentas</p>
          <h2 className="mt-1 text-xl font-semibold">Saldos disponibles</h2>
        </div>
        <span className="text-xs text-muted">{loading ? "Cargando..." : `${accounts.length} conectadas`}</span>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => <AccountSkeleton key={i} />)
        ) : (
          <>
            {accounts.map((account, index) => (
              <article
                key={account.accountId}
                className={`rounded-2xl border p-5 ${index === 0 ? "border-primary/50 bg-primary text-primary-foreground" : "border-line bg-surface"}`}
              >
                <div className="flex items-start justify-between">
                  <p className="text-sm font-medium opacity-75">{account.ownerName}</p>
                  <span className="font-mono text-xs opacity-60">{index === 0 ? "ARS" : "••••"}</span>
                </div>
                <p className="mt-8 text-3xl font-semibold tracking-tight">{formatBalance(account.balance)}</p>
                <p className="mt-3 truncate font-mono text-[11px] opacity-60">{account.accountId}</p>
              </article>
            ))}
            {accounts.length === 0 && <p className="text-sm text-muted">No hay cuentas disponibles.</p>}
          </>
        )}
      </div>
    </section>
  );
}
