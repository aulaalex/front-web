export interface SessionData {
  email: string;
  senha: string;
  cliente: string;
  grupo_cliente: string | null;
  scope_mode: string | null;
  scope_value: string | null;
  display_name: string;
  cor_cliente: string | null;
  cor_grupo: string | null;
  cor_ativa: string | null;
}

const SESSION_KEY = "cg_session";

export function saveSession(session: SessionData): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function loadSession(): SessionData | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  localStorage.removeItem(SESSION_KEY);
}
