"use client";

import { useState } from "react";
import { createTransfer, fetchAccounts, fetchLedger, fetchReceiptUrl, ReceiptNotReadyError } from "@/lib/api";

type Phase = "idle" | "sent" | "processing" | "liquidado" | "revertido" | "generating" | "ready";
type NodeStatus = "pending" | "active" | "done";

interface FlowState {
  phase: Phase;
  transferId: string | null;
  receiptUrl: string | null;
}

interface Banner {
  kind: "error" | "timeout";
  message: string;
}

interface NodeDef {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  why: string;
}

const W = 190;
const H = 70;
const GAP = 25;
const CANVAS_W = 900;

const ROW_TOP_Y = 20;
const ROW_MID_Y = 170;
const LEDGER_Y = 270;
const ROW_BOTTOM_Y = 410;

function rowX(index: number, count: number): number {
  const rowWidth = count * W + (count - 1) * (W + GAP - W);
  const start = (CANVAS_W - rowWidth) / 2;
  return start + index * (W + GAP);
}

// Filas de hasta 4 cajas, con DynamoDB Ledger centrada como su propia fila --
// el camino principal (frontend -> ... -> coelsa) ocupa dos filas cortas en vez
// de una sola fila ancha que obligaba a scrollear horizontal.
const NODES: NodeDef[] = [
  { id: "frontend", label: "Frontend", x: rowX(0, 4), y: ROW_TOP_Y, w: W, h: H, why: "Backoffice en Vercel, no S3+CloudFront -- evita gasto innecesario para el volumen de tráfico de una demo." },
  { id: "apigw", label: "API Gateway", x: rowX(1, 4), y: ROW_TOP_Y, w: W, h: H, why: "HTTP API con JWT authorizer nativo de Cognito, sin código propio de validación -- always-free hasta 1M requests/mes (ADR-005)." },
  { id: "coreapi", label: "Core API", x: rowX(2, 4), y: ROW_TOP_Y, w: W, h: H, why: "Node.js en Lambda, nunca EC2: always-free hasta 1M invocaciones/mes (ADR-002/003). El balance se protege con escritura atómica, nunca con locks (ADR-006)." },
  { id: "sns", label: "SNS", x: rowX(3, 4), y: ROW_TOP_Y, w: W, h: H, why: "Publica el evento de transferencia. Se eligió sobre EventBridge porque SNS es always-free garantizado (1M req/mes); EventBridge cobra desde el primer evento (ADR-008)." },
  { id: "sqs", label: "SQS", x: rowX(0, 3), y: ROW_MID_Y, w: W, h: H, why: "Cola que desacopla el pedido del procesamiento. Un mensaje por invocación (BatchSize 1), sin costo extra (Lambda always-free)." },
  { id: "worker", label: "Worker", x: rowX(1, 3), y: ROW_MID_Y, w: W, h: H, why: "Orquesta: invoca a Mock COELSA y, según el resultado, liquida o revierte la transferencia. Idempotente -- SQS entrega at-least-once." },
  { id: "coelsa", label: "Mock COELSA", x: rowX(2, 3), y: ROW_MID_Y, w: W, h: H, why: "Simula la cámara compensadora real: 1.5s de latencia artificial y 15% de fallas controladas a propósito -- una transferencia interbancaria real nunca es instantánea ni siempre exitosa." },
  { id: "ledger", label: "DynamoDB Ledger", x: (CANVAS_W - 280) / 2, y: LEDGER_Y, w: 280, h: 100, why: "Append-only: nunca se hace UPDATE sobre una transacción, solo INSERT de nuevos estados. Capacidad provisioned fija (25/25 WCU/RCU) para que el costo sea $0 garantizado por contrato (ADR-007)." },
  { id: "streams", label: "DynamoDB Streams", x: rowX(0, 3), y: ROW_BOTTOM_Y, w: W, h: H, why: "Dispara la Lambda de PDF en vez de que el Worker la invoque directo -- un fallo generando el comprobante nunca puede afectar el resultado real de la transferencia (ADR-010)." },
  { id: "pdf", label: "PDF (Lambda)", x: rowX(1, 3), y: ROW_BOTTOM_Y, w: W, h: H, why: "Genera el comprobante con pdfkit (sin binarios nativos) y lo sube a S3. Consumidor pasivo del stream, no hay invocación directa." },
  { id: "s3", label: "S3 (privado)", x: rowX(2, 3), y: ROW_BOTTOM_Y, w: W, h: H, why: "Bucket con Block Public Access; se guarda la key del PDF en DynamoDB, nunca la URL. Presigned URL de 5 min. Lifecycle expira los comprobantes a los 30 días (ADR-011)." },
];

const NODE_BY_ID = new Map(NODES.map((n) => [n.id, n]));
const MAIN_PATH = ["frontend", "apigw", "coreapi", "sns", "sqs", "worker", "coelsa", "ledger", "streams", "pdf", "s3"] as const;
const CANVAS_H = ROW_BOTTOM_Y + H + 20;

function statusFor(nodeId: string, phase: Phase): NodeStatus {
  const early = ["frontend", "apigw", "coreapi"];
  const mid = ["sns", "sqs", "worker", "coelsa"];

  if (early.includes(nodeId)) return phase === "idle" ? "pending" : "done";

  if (nodeId === "ledger") {
    if (phase === "idle" || phase === "sent" || phase === "processing") return "pending";
    if (phase === "liquidado" || phase === "revertido") return "active";
    return "done"; // generating | ready
  }

  if (mid.includes(nodeId)) {
    if (phase === "idle" || phase === "sent") return "pending";
    if (phase === "processing") return "active";
    return "done";
  }

  // streams | pdf | s3 -- se quedan "pending" para siempre si la corrida terminó revertida
  if (phase === "generating") return "active";
  if (phase === "ready") return "done";
  return "pending";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const POLL_INTERVAL_MS = 1_000;
const TIMEOUT_MS = 30_000;

function nodeClasses(status: NodeStatus): string {
  if (status === "done") return "border-success/40 bg-success/10";
  if (status === "active") return "border-primary bg-primary/10 animate-pulse";
  return "border-line bg-surface";
}

function edgeColor(status: NodeStatus): string {
  if (status === "done") return "var(--success)";
  if (status === "active") return "var(--primary)";
  return "var(--line)";
}

export default function ArchitectureFlow() {
  const [state, setState] = useState<FlowState>({ phase: "idle", transferId: null, receiptUrl: null });
  const [running, setRunning] = useState(false);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [selected, setSelected] = useState<string>("coelsa");

  async function runTestTransfer() {
    setRunning(true);
    setBanner(null);
    setState({ phase: "idle", transferId: null, receiptUrl: null });

    try {
      const accounts = await fetchAccounts();
      if (accounts.length < 2) {
        setBanner({ kind: "error", message: "Hacen falta al menos 2 cuentas para disparar una transferencia de prueba." });
        return;
      }
      const [from, to] = accounts;
      const transferId = `tr-arch-demo-${crypto.randomUUID()}`;

      // El 202 de acá ya confirma DEBITADO real -- no hace falta pollear para esta etapa.
      // La pausa es solo para que se vea el checkpoint antes de saltar a la siguiente etapa.
      await createTransfer({ transferId, fromAccountId: from.accountId, toAccountId: to.accountId, amount: 1 });
      setState({ phase: "sent", transferId, receiptUrl: null });
      await sleep(700);

      setState((s) => ({ ...s, phase: "processing" }));
      const settledStatus = await pollForSettlement(transferId);
      if (!settledStatus) {
        setBanner({ kind: "timeout", message: "La transferencia está tardando más de lo esperado en liquidar. Puede ser un reintento del Worker -- mirá la pestaña Actividad en unos segundos." });
        return;
      }

      if (settledStatus === "REVERTIDO") {
        setState((s) => ({ ...s, phase: "revertido" }));
        return;
      }

      setState((s) => ({ ...s, phase: "liquidado" }));
      await sleep(700);
      setState((s) => ({ ...s, phase: "generating" }));
      const receiptUrl = await pollForReceipt(transferId);
      if (!receiptUrl) {
        setBanner({ kind: "timeout", message: "La transferencia liquidó pero el comprobante está tardando más de lo esperado en generarse." });
        return;
      }
      setState((s) => ({ ...s, phase: "ready", receiptUrl }));
    } catch (err) {
      setBanner({ kind: "error", message: err instanceof Error ? err.message : "No se pudo completar la transferencia de prueba" });
    } finally {
      setRunning(false);
    }
  }

  async function pollForSettlement(transferId: string): Promise<"LIQUIDADO" | "REVERTIDO" | null> {
    const deadline = Date.now() + TIMEOUT_MS;
    while (Date.now() < deadline) {
      const ledger = await fetchLedger();
      const settled = ledger.find((entry) => entry.transferId === transferId && (entry.status === "LIQUIDADO" || entry.status === "REVERTIDO"));
      if (settled) return settled.status as "LIQUIDADO" | "REVERTIDO";
      await sleep(POLL_INTERVAL_MS);
    }
    return null;
  }

  async function pollForReceipt(transferId: string): Promise<string | null> {
    const deadline = Date.now() + TIMEOUT_MS;
    while (Date.now() < deadline) {
      try {
        return await fetchReceiptUrl(transferId);
      } catch (err) {
        if (!(err instanceof ReceiptNotReadyError)) throw err;
        await sleep(POLL_INTERVAL_MS);
      }
    }
    return null;
  }

  const isRevertido = state.phase === "revertido";
  const selectedNode = NODE_BY_ID.get(selected);

  function edgeBetween(fromId: string, toId: string, statusNodeId: string) {
    const a = NODE_BY_ID.get(fromId);
    const b = NODE_BY_ID.get(toId);
    if (!a || !b) return null;
    const status = statusFor(statusNodeId, state.phase);
    const sameRow = a.y === b.y;
    const x1 = sameRow ? a.x + a.w : a.x + a.w / 2;
    const y1 = sameRow ? a.y + a.h / 2 : a.y + a.h;
    const x2 = sameRow ? b.x : b.x + b.w / 2;
    const y2 = sameRow ? b.y + b.h / 2 : b.y;
    return <line key={`${fromId}-${toId}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={edgeColor(status)} strokeWidth={2} markerEnd="url(#arrow)" />;
  }

  return (
    <section>
      <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted">Cómo funciona por dentro</p>
          <h2 className="mt-1 text-xl font-semibold">Arquitectura en vivo</h2>
          <p className="mt-2 max-w-lg text-sm text-muted">
            Disparás una transferencia real de $0,01 y mirás cada caja activarse a medida que pasa de verdad en AWS -- nada de esto es una animación armada, son eventos reales observados por polling.
          </p>
          <p className="mt-2 max-w-lg text-xs text-muted">💡 Cada caja es clickeable -- mostramos el motivo de esa elección de arquitectura debajo del diagrama.</p>
        </div>
        <button
          onClick={runTestTransfer}
          disabled={running}
          className="shrink-0 rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground transition hover:brightness-105 disabled:opacity-50"
        >
          {running ? "Corriendo..." : "Disparar transferencia de prueba"}
        </button>
      </div>

      {banner && (
        <p role="alert" className={`mb-6 rounded-xl border px-4 py-3 text-sm ${banner.kind === "error" ? "border-danger/30 bg-danger/10 text-danger" : "border-warning/30 bg-warning/10 text-warning"}`}>
          {banner.message}
        </p>
      )}

      <div className="rounded-2xl border border-line bg-surface p-4">
        <svg viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`} width="100%" height="auto" className="block">
          <defs>
            <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill="var(--muted)" />
            </marker>
          </defs>

          {MAIN_PATH.slice(0, -1).map((id, i) => edgeBetween(id, MAIN_PATH[i + 1], MAIN_PATH[i + 1]))}

          {NODES.map((node) => {
            const status = statusFor(node.id, state.phase);
            const isSelected = selected === node.id;
            return (
              <g key={node.id} onClick={() => setSelected(node.id)} className="cursor-pointer">
                <rect
                  x={node.x}
                  y={node.y}
                  width={node.w}
                  height={node.h}
                  rx={14}
                  className={`${nodeClasses(status)} transition hover:brightness-125`}
                  fill="var(--surface)"
                  stroke={isSelected ? "var(--primary)" : status === "done" ? "var(--success)" : status === "active" ? "var(--primary)" : "var(--line)"}
                  strokeWidth={isSelected ? 2.5 : 1.5}
                  fillOpacity={status === "done" ? 0.12 : status === "active" ? 0.14 : 1}
                />
                {node.id === "ledger" ? (
                  <>
                    <text x={node.x + node.w / 2} y={node.y + 26} textAnchor="middle" className="fill-foreground text-[13px] font-semibold">
                      DynamoDB Ledger
                    </text>
                    {state.phase === "idle" || state.phase === "sent" || state.phase === "processing" ? (
                      <text x={node.x + node.w / 2} y={node.y + 52} textAnchor="middle" className="fill-muted text-[11px]">
                        ✓ Liquida ~85% · ✗ Revierte ~15%
                      </text>
                    ) : (
                      <text x={node.x + node.w / 2} y={node.y + 52} textAnchor="middle" className={`text-[12px] font-semibold ${isRevertido ? "fill-danger" : "fill-success"}`}>
                        {isRevertido ? "REVERTIDO" : "LIQUIDADO"}
                      </text>
                    )}
                    <text x={node.x + node.w / 2} y={node.y + 72} textAnchor="middle" className="fill-muted text-[10px]">
                      append-only · sin UPDATE
                    </text>
                  </>
                ) : (
                  <text x={node.x + node.w / 2} y={node.y + node.h / 2 + 4} textAnchor="middle" className="fill-foreground text-[12px] font-medium">
                    {node.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {isRevertido && (
        <p className="mt-4 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          Esta corrida terminó revertida -- Mock COELSA rechazó el pago (le tocó el 15% simulado) y el Worker devolvió el crédito automáticamente. No hay comprobante para una transferencia revertida.
        </p>
      )}

      {selectedNode && (
        <div className="mt-4 rounded-2xl border border-line bg-surface-raised p-5">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">{selectedNode.label}</p>
          <p className="mt-2 text-sm leading-6 text-muted">{selectedNode.why}</p>
          {selectedNode.id === "s3" && state.receiptUrl && (
            <a
              href={state.receiptUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-block rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-primary transition hover:border-primary/50"
            >
              Ver comprobante real
            </a>
          )}
        </div>
      )}
    </section>
  );
}
