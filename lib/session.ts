import type { CognitoTokens } from "./cognito";

const STORAGE_KEY = "transfer-module:session";

interface StoredSession {
  idToken: string;
  accessToken: string;
  refreshToken: string;
  email: string;
}

export function saveSession(tokens: CognitoTokens, email: string): void {
  const session: StoredSession = { ...tokens, email };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export function getSession(): StoredSession | null {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredSession;
  } catch {
    return null;
  }
}

export function updateTokens(idToken: string, accessToken: string): void {
  const session = getSession();
  if (!session) return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...session, idToken, accessToken }));
}

export function clearSession(): void {
  localStorage.removeItem(STORAGE_KEY);
}
