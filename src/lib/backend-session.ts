/**
 * Server-only helpers that keep a NextAuth session alive against the backend.
 *
 * Why this exists: NextAuth's `authorize()` calls `POST /auth/login` from the
 * Next.js server, so the backend's httpOnly `refreshToken` cookie never reaches
 * the browser. We capture it from the login response's `Set-Cookie`, keep it
 * inside the encrypted NextAuth JWT (never in the client `session`), and
 * refresh the access token server-side in the `jwt` callback.
 * Keeping it per app also stops the localhost dashboards from overwriting one
 * another's cookie (browser cookies are not isolated by port).
 *
 * Identical copies live in every frontend (website, bookkeeper, owner, admin).
 */

/** Refresh this long before the access token actually expires. */
export const REFRESH_SKEW_MS = 60_000;
const FALLBACK_TTL_MS = 60 * 60 * 1000;

/** Login error codes surfaced to the sign-in form via `signIn(...).error`. */
export const LOGIN_ERRORS = {
  emailNotVerified: "EMAIL_NOT_VERIFIED",
  invalidCredentials: "CredentialsSignin",
} as const;

/** Reads the `exp` claim of a backend JWT (no verification; the backend verifies). */
export function getTokenExpiry(accessToken: string, now = Date.now()): number {
  try {
    const payload = JSON.parse(
      Buffer.from(accessToken.split(".")[1] ?? "", "base64url").toString(),
    ) as { exp?: unknown };
    if (typeof payload.exp === "number") return payload.exp * 1000;
  } catch {
    // fall through
  }
  return now + FALLBACK_TTL_MS;
}

/** Extracts the backend `refreshToken` value from a login response's `Set-Cookie`. */
export function extractRefreshToken(headers: Headers): string | undefined {
  const cookies =
    typeof headers.getSetCookie === "function"
      ? headers.getSetCookie()
      : (headers.get("set-cookie") ?? "").split(/,(?=\s*[^;,=\s]+=)/);
  for (const cookie of cookies) {
    const match = /^\s*refreshToken=([^;]*)/.exec(cookie);
    if (match?.[1]) return decodeURIComponent(match[1]);
  }
  return undefined;
}

/** True when the access token is missing or inside the refresh window. */
export function needsRefresh(
  accessTokenExpires: number | undefined,
  now = Date.now(),
): boolean {
  return !accessTokenExpires || now >= accessTokenExpires - REFRESH_SKEW_MS;
}

export type RefreshedTokens = {
  accessToken: string;
  accessTokenExpires: number;
};

/**
 * Exchanges the stored refresh token for a new access token.
 * Returns `null` when the refresh token is invalid/expired or the user was
 * suspended / had their password changed (backend bumps `tokenVersion`).
 * Throws on network errors so a blip doesn't log everyone out.
 */
export async function refreshAccessToken(
  apiUrl: string,
  refreshToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<RefreshedTokens | null> {
  const res = await fetchImpl(`${apiUrl}/auth/refresh`, {
    method: "POST",
    headers: { Cookie: `refreshToken=${encodeURIComponent(refreshToken)}` },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  if (res.status === 401 || res.status === 403) return null;
  if (!res.ok) throw new Error(`Refresh failed with status ${res.status}`);
  const body = (await res.json()) as { data?: { accessToken?: unknown } };
  const accessToken = body.data?.accessToken;
  if (typeof accessToken !== "string" || !accessToken) return null;
  return { accessToken, accessTokenExpires: getTokenExpiry(accessToken) };
}

/** Reads the backend error `code` (e.g. EMAIL_NOT_VERIFIED) from a failed response. */
export async function readErrorCode(
  res: Response,
): Promise<string | undefined> {
  try {
    const body = (await res.clone().json()) as { code?: unknown };
    return typeof body.code === "string" ? body.code : undefined;
  } catch {
    return undefined;
  }
}

type SessionToken = {
  accessToken?: string;
  accessTokenExpires?: number;
  refreshToken?: string;
  error?: string;
};

/**
 * The `jwt` callback's expiry branch: keep, refresh, or mark the session dead.
 * Network failures keep the current token (the next request retries).
 */
export async function ensureFreshToken<T extends SessionToken>(
  token: T,
  apiUrl: string,
  fetchImpl: typeof fetch = fetch,
): Promise<T> {
  if (token.error) return token;
  if (!needsRefresh(token.accessTokenExpires)) return token;
  if (!token.refreshToken) {
    return { ...token, accessToken: "", error: "RefreshAccessTokenError" };
  }
  try {
    const refreshed = await refreshAccessToken(
      apiUrl,
      token.refreshToken,
      fetchImpl,
    );
    if (!refreshed) {
      return {
        ...token,
        accessToken: "",
        refreshToken: undefined,
        error: "RefreshAccessTokenError",
      };
    }
    return { ...token, ...refreshed, error: undefined };
  } catch {
    // Backend unreachable: keep the session untouched. `error` is terminal, so
    // setting it here would log users out on a network blip; instead the next
    // session read (e.g. the API client's 401 retry) attempts the refresh again.
    return token;
  }
}
