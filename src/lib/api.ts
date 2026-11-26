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

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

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

/** Calls the backend as the signed-in admin and unwraps the response envelope. */
export async function apiRequest<T, M = ListMeta>(
  path: string,
  options: { method?: string; body?: unknown; query?: Query } = {},
): Promise<ApiEnvelope<T, M>> {
  const session = await getSession();
  const headers: Record<string, string> = {};
  if (session?.accessToken)
    headers.Authorization = `Bearer ${session.accessToken}`;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  let response: Response;
  try {
    response = await fetch(backendUrl(path, options.query), {
      method: options.method ?? "GET",
      headers,
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
      cache: "no-store",
    });
  } catch {
    throw new ApiError("Unable to reach the server. Please try again.", 0);
  }

  const json = (await response.json().catch(() => ({}))) as Partial<
    ApiEnvelope<T, M>
  >;
  if (response.status === 401) {
    await signOut({ callbackUrl: "/signin" });
  }
  if (!response.ok || json.success === false) {
    throw new ApiError(
      typeof json.message === "string" && json.message
        ? json.message
        : "Something went wrong. Please try again.",
      response.status,
    );
  }
  return json as ApiEnvelope<T, M>;
}

export function errorMessage(error: unknown, fallback?: string): string {
  if (error instanceof ApiError) return error.message;
  return fallback ?? "Something went wrong. Please try again.";
}
