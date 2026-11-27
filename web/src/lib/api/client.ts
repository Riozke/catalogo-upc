import { config } from "../../config";
import { clearToken, getToken } from "../session";
import { describeError, errorIdOf, NETWORK_MESSAGE } from "./errors";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** Reference of a 500, so support can find the server-side log (Q-5). */
    readonly errorId?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function send(path: string, init: RequestInit, headers: Headers): Promise<Response> {
  try {
    return await fetch(`${config.apiUrl}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, NETWORK_MESSAGE);
  }
}

async function parse<T>(response: Response): Promise<T> {
  // 204 No Content (DELETE) has no body to read.
  if (response.status === 204) return undefined as T;
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      response.status,
      describeError(response.status, body, response.statusText),
      errorIdOf(body),
    );
  }
  return body as T;
}

/**
 * Calls a protected endpoint with `Authorization: Bearer`. A 401 means the
 * token is missing, expired or rejected, so the session is dropped and the
 * route guard sends the user back to login. `X-Jwt-Secret` is never sent.
 */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const response = await send(path, init, headers);
  if (response.status === 401) clearToken();
  return parse<T>(response);
}

/**
 * Signs in with `POST /auth/login` and a JSON body (never the query string).
 * A 401 here is a failed login, not an expired session, so nothing is cleared.
 */
export async function login(username: string, password: string): Promise<string> {
  const headers = new Headers({ "Content-Type": "application/json" });
  const response = await send(
    "/auth/login",
    { method: "POST", body: JSON.stringify({ username, password }) },
    headers,
  );
  const { accessToken } = await parse<{ accessToken: string }>(response);
  return accessToken;
}
