import { tokenStorage } from './tokenStorage';

/**
 * Talks to fiados-api. The access token (15 min) lives only in memory; the refresh token (30 days)
 * in secure storage. On a 401 the client refreshes once and retries, so a session lasts a month
 * without asking for the password again.
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');

/** Error from the API with the stable code the server sends ("sale.has-payments", …). */
export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string) {
    super(code);
  }
}

interface Tokens {
  accessToken: string;
  refreshToken: string;
}

let accessToken: string | null = null;
let refreshing: Promise<boolean> | null = null;
let onSessionLost: () => void = () => {};

/** The session provider registers what to do when the refresh token stops working. */
export function setSessionLostHandler(handler: () => void) {
  onSessionLost = handler;
}

async function send(method: string, path: string, body?: unknown, token?: string | null): Promise<Response> {
  try {
    return await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    // fetch only rejects when the request never got an answer (no signal, server down).
    throw new ApiError(0, 'network.offline');
  }
}

async function parse<T>(response: Response): Promise<T> {
  if (response.ok) {
    return (response.status === 204 ? undefined : await response.json()) as T;
  }
  let code = `http.${response.status}`;
  try {
    const problem = await response.json();
    if (typeof problem?.code === 'string') code = problem.code;
  } catch { /* not JSON */ }
  throw new ApiError(response.status, code);
}

async function storeTokens(tokens: Tokens) {
  accessToken = tokens.accessToken;
  await tokenStorage.set(tokens.refreshToken);
}

/**
 * Single flight: if three requests get a 401 at once, they all wait for ONE refresh. Two
 * parallel refreshes would present the same token twice, which the server treats as theft
 * and answers by closing the session.
 */
function refreshSession(): Promise<boolean> {
  refreshing ??= (async () => {
    try {
      const refreshToken = await tokenStorage.get();
      if (!refreshToken) return false;
      const response = await send('POST', '/api/auth/refresh', { refreshToken });
      if (response.status === 401) {
        await tokenStorage.clear();
        accessToken = null;
        return false;
      }
      await storeTokens(await parse<Tokens>(response));
      return true;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

/** Authenticated request. Refreshes the access token once if it expired. */
export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  if (!accessToken) await refreshSession();
  let response = await send(method, path, body, accessToken);
  if (response.status === 401) {
    if (await refreshSession()) {
      response = await send(method, path, body, accessToken);
    }
    if (response.status === 401) {
      onSessionLost();
    }
  }
  return parse<T>(response);
}

export const auth = {
  async login(email: string, password: string) {
    await storeTokens(await parse<Tokens>(await send('POST', '/api/auth/login', { email, password })));
  },
  async register(email: string, password: string, businessName: string) {
    await storeTokens(await parse<Tokens>(await send('POST', '/api/auth/register', {
      email, password, businessName,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      currency: 'MXN',
    })));
  },
  /** On app start: is there a saved session that still works? */
  restore: () => refreshSession(),
  async logout() {
    const refreshToken = await tokenStorage.get();
    accessToken = null;
    await tokenStorage.clear();
    if (refreshToken) {
      // Best effort: even offline, the phone forgets the session.
      await send('POST', '/api/auth/logout', { refreshToken }).catch(() => undefined);
    }
  },
  async deleteAccount(password: string) {
    await request<void>('DELETE', '/api/me', { password });
    accessToken = null;
    await tokenStorage.clear();
  },
};
