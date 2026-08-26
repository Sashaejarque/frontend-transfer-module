"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { login } from "@/lib/cognito";
import { saveSession } from "@/lib/session";

function Mark() { return <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground"><span className="text-xl font-bold">N</span></div>; }

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("demo1@transfer.test");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  async function handleSubmit(event: React.FormEvent) { event.preventDefault(); setError(null); setLoading(true); try { const tokens = await login(email, password); saveSession(tokens, email); router.push("/dashboard"); } catch (err) { setError(err instanceof Error ? err.message : "No se pudo iniciar sesión"); } finally { setLoading(false); } }
  return <main className="flex min-h-screen flex-1 items-center justify-center p-6 lg:p-10"><div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl lg:grid-cols-[1.1fr_0.9fr]"><section className="hidden flex-col justify-between bg-surface-raised p-10 lg:flex"><div><Mark /><p className="mt-8 font-mono text-xs uppercase tracking-[0.25em] text-muted">Nexo wallet</p><h1 className="mt-5 max-w-md text-5xl font-semibold leading-[1.05] tracking-tight">Tu dinero, <span className="text-primary">en movimiento.</span></h1><p className="mt-6 max-w-sm text-base leading-7 text-muted">Una experiencia clara para mover fondos, revisar saldos y seguir cada transferencia de punta a punta.</p></div><div className="flex items-center gap-3 text-sm text-muted"><span className="size-2 rounded-full bg-success" /> Plataforma operativa · Entorno demo</div></section><section className="p-8 sm:p-12"><div className="lg:hidden"><Mark /></div><div className="mt-8 lg:mt-0"><p className="text-sm text-muted">Bienvenido de nuevo</p><h2 className="mt-2 text-3xl font-semibold tracking-tight">Ingresá a tu wallet</h2><p className="mt-3 text-sm leading-6 text-muted">Usá una cuenta demo para explorar el circuito de transferencias.</p></div><form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-5"><label className="flex flex-col gap-2 text-sm font-medium">Email<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-xl border border-line bg-background px-4 py-3 outline-none transition focus:border-primary" /></label><label className="flex flex-col gap-2 text-sm font-medium">Password<input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="rounded-xl border border-line bg-background px-4 py-3 outline-none transition focus:border-primary" /></label>{error && <p role="alert" className="text-sm text-danger">{error}</p>}<button type="submit" disabled={loading} className="mt-2 rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground transition hover:brightness-105 disabled:opacity-50">{loading ? "Ingresando..." : "Ingresar a Nexo"}</button></form><p className="mt-8 text-xs leading-5 text-muted">Usuarios demo: demo1@transfer.test, demo2@transfer.test, demo3@transfer.test</p></section></div></main>;
}
