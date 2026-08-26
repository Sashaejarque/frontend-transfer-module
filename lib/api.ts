import type { Account, LedgerEntry, TransferRequestDTO, TransferResponseDTO } from "contracts-transfers-modules";
import { refreshSession } from "./cognito";
import { clearSession, getSession, updateTokens } from "./session";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";

export class UnauthenticatedError extends Error {}
export class ReceiptNotReadyError extends Error {}

async function authenticatedFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const session = getSession();
  if (!session) throw new UnauthenticatedError("No hay sesión activa");

  const doFetch = (token: string) =>
    fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: { ...options.headers, Authorization: `Bearer ${token}`, "content-type": "application/json" },
    });

  let response = await doFetch(session.idToken);

  // El IdToken de Cognito expira (~1h, ver AWS-9) -- si el backend rechaza, se intenta refrescar
  // con el refresh token una sola vez antes de rendirse.
  if (response.status === 401) {
    try {
      const refreshed = await refreshSession(session.refreshToken);
      updateTokens(refreshed.idToken, refreshed.accessToken);
      response = await doFetch(refreshed.idToken);
    } catch {
      clearSession();
      throw new UnauthenticatedError("La sesión expiró, volvé a iniciar sesión");
    }
  }

  return response;
}

export async function fetchAccounts(): Promise<Account[]> {
  const response = await authenticatedFetch("/accounts");
  if (!response.ok) throw new Error("No se pudieron obtener las cuentas");
  return response.json();
}

export async function fetchLedger(): Promise<LedgerEntry[]> {
  const response = await authenticatedFetch("/ledger");
  if (!response.ok) throw new Error("No se pudo obtener el historial");
  return response.json();
}

export async function createTransfer(input: TransferRequestDTO): Promise<TransferResponseDTO> {
  const response = await authenticatedFetch("/transferencias", {
    method: "POST",
    body: JSON.stringify(input),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.message ?? "No se pudo crear la transferencia");
  return body as TransferResponseDTO;
}

export async function fetchReceiptUrl(transferId: string): Promise<string> {
  const response = await authenticatedFetch(`/transfers/${transferId}/receipt`);
  if (response.status === 404) throw new ReceiptNotReadyError("El comprobante todavía no está listo");
  if (!response.ok) throw new Error("No se pudo obtener el comprobante");
  const body = (await response.json()) as { url: string };
  return body.url;
}
