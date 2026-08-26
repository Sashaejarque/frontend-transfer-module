"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getSession } from "@/lib/session";
import DashboardSidebar from "@/components/DashboardSidebar";
import ArchitectureFlow from "@/components/ArchitectureFlow";

export default function ArquitecturaPage() {
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    const session = getSession();
    if (!session) {
      router.push("/");
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEmail(session.email);
  }, [router]);

  return (
    <main className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col gap-8 px-5 py-5 sm:px-8 lg:flex-row lg:gap-10 lg:px-10">
      <DashboardSidebar email={email} />
      <div className="min-w-0 flex-1">
        <header className="mb-8">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted">Panel de control</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Arquitectura</h1>
        </header>
        <ArchitectureFlow />
      </div>
    </main>
  );
}
