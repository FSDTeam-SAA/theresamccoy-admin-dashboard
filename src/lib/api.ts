import { getSession, signOut } from "next-auth/react";

/** Pagination metadata returned by list endpoints. */
export type ListMeta = { total?: number; page?: number; limit?: number };

/** Standard backend response: { statusCode, success, message, meta, data }. */
export type ApiEnvelope<T, M = ListMeta> = {
  success?: boolean;
  message?: string;
  meta?: M;
  data: T;
};

export type ErrorSource = { path: string | number; message: string };

/** Backend error with its stable `code` (if any) and field-level `errorSources`. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly errorSources: ErrorSource[] = [],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** AI endpoints (CV generate/refine, evaluate-ai) take up to ~45 s server-side. */
export const AI_REQUEST_TIMEOUT_MS = 60_000;

type Query = Record<string, string | number | undefined | null>;

function backendUrl(path: string, query?: Query): string {
  const base = process.env.NEXT_PUBLIC_BACKEND_API_URL;
  if (!base) throw new ApiError("Backend URL is not configured", 0);
  const url = new URL(`${base.replace(/\/$/, "")}${path}`);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "")
      url.searchParams.set(key, String(value));
  }
  return url.toString();
}

type RequestOptions = {
  method?: string;
  /** JSON-serialisable value, or FormData for multipart routes (sent as-is). */
  body?: unknown;
  query?: Query;
  /** Defaults to 15 s; use AI_REQUEST_TIMEOUT_MS for AI endpoints. */
  timeoutMs?: number;
};

async function send(
  path: string,
  options: RequestOptions,
  accessToken?: string,
): Promise<Response> {
  const headers: Record<string, string> = {};
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  const isForm = options.body instanceof FormData;
  // The browser sets the multipart boundary itself for FormData.
  if (options.body !== undefined && !isForm)
    headers["Content-Type"] = "application/json";
  try {
    return await fetch(backendUrl(path, options.query), {
      method: options.method ?? "GET",
      headers,
      body:
        options.body === undefined
          ? undefined
          : isForm
            ? (options.body as FormData)
            : JSON.stringify(options.body),
      cache: "no-store",
      signal: AbortSignal.timeout(options.timeoutMs ?? 15_000),
    });
  } catch {
    throw new ApiError("Unable to reach the server. Please try again.", 0);
  }
}

/** Calls the backend as the signed-in admin and unwraps the response envelope. */
export async function apiRequest<T, M = ListMeta>(
  path: string,
  options: RequestOptions = {},
): Promise<ApiEnvelope<T, M>> {
  let session = await getSession();
  let response = await send(path, options, session?.accessToken);

  if (response.status === 401) {
    // Re-reading the session runs the jwt callback, which refreshes the access
    // token server-side. Retry once; sign out only if the session is gone.
    session = await getSession();
    if (session?.accessToken && !session.error) {
      response = await send(path, options, session.accessToken);
    }
    if (response.status === 401) {
      await signOut({ callbackUrl: "/signin" });
    }
  }

  const json = (await response.json().catch(() => ({}))) as Partial<
    ApiEnvelope<T, M>
  > & { code?: unknown; errorSources?: ErrorSource[] };
  if (!response.ok || json.success === false) {
    throw new ApiError(
      typeof json.message === "string" && json.message
        ? json.message
        : "Something went wrong. Please try again.",
      response.status,
      typeof json.code === "string" ? json.code : undefined,
      Array.isArray(json.errorSources) ? json.errorSources : [],
    );
  }
  return json as ApiEnvelope<T, M>;
}

export function errorMessage(error: unknown, fallback?: string): string {
  if (error instanceof ApiError) return error.message;
  return fallback ?? "Something went wrong. Please try again.";
}

/**
 * Downloads a file the API generates (CSV exports) with the admin's token, then
 * hands it to the browser as a normal download.
 */
export async function downloadFile(
  path: string,
  filename: string,
  query?: Query,
): Promise<void> {
  let session = await getSession();
  let response = await send(path, { query }, session?.accessToken);
  if (response.status === 401) {
    session = await getSession();
    if (session?.accessToken && !session.error)
      response = await send(path, { query }, session.accessToken);
  }
  if (!response.ok) {
    const json = (await response.json().catch(() => ({}))) as {
      message?: string;
    };
    throw new ApiError(
      json.message || "Download failed. Please try again.",
      response.status,
    );
  }
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
