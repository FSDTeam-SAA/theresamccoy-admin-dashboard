import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";

type BackendLoginResponse = {
  success?: boolean;
  message?: string;
  data?: {
    accessToken?: string;
    user?: {
      _id?: string;
      id?: string;
      firstName?: string | null;
      lastName?: string | null;
      email?: string;
      role?: string;
      profilePicture?: string | null;
    };
  };
};

const FALLBACK_TTL_MS = 60 * 60 * 1000;

/** Reads the `exp` claim of the backend JWT (the backend verifies the signature). */
function getTokenExpiry(accessToken: string): number {
  try {
    const payload = JSON.parse(
      Buffer.from(accessToken.split(".")[1] ?? "", "base64url").toString(),
    ) as { exp?: unknown };
    if (typeof payload.exp === "number") return payload.exp * 1000;
  } catch {
    // fall through
  }
  return Date.now() + FALLBACK_TTL_MS;
}

/** Backend base URL including /api/v1, e.g. https://api.example.com/api/v1 */
export function getBackendUrl(): string {
  const raw = process.env.NEXT_PUBLIC_BACKEND_API_URL;
  if (!raw) throw new Error("NEXT_PUBLIC_BACKEND_API_URL is not configured");
  return raw.replace(/\/$/, "");
}

export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  pages: { signIn: "/signin" },
  session: {
    strategy: "jwt",
    maxAge: 7 * 24 * 60 * 60, // 7 days, matching the backend access token
  },
  cookies: {
    sessionToken: {
      name: "next-auth.session-token-admin",
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: process.env.NODE_ENV === "production",
      },
    },
  },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "text", placeholder: "email" },
        password: {
          label: "Password",
          type: "password",
          placeholder: "password",
        },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Please enter your email and password");
        }

        let res: Response;
        try {
          res = await fetch(`${getBackendUrl()}/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: credentials.email,
              password: credentials.password,
            }),
            cache: "no-store",
            signal: AbortSignal.timeout(10_000),
          });
        } catch {
          throw new Error("Unable to reach the server. Please try again.");
        }

        const response = (await res
          .json()
          .catch(() => ({}))) as BackendLoginResponse;
        const user = response.data?.user;
        const accessToken = response.data?.accessToken;
        if (!res.ok || !user || !accessToken) {
          throw new Error("Invalid email or password");
        }
        if (user.role !== "admin") {
          throw new Error("Only administrators can access this dashboard");
        }

        const name =
          [user.firstName, user.lastName].filter(Boolean).join(" ").trim() ||
          credentials.email;
        return {
          id: String(user._id || user.id),
          name,
          // Contact fields are redacted from login responses; use the submitted email.
          email: user.email ?? credentials.email,
          role: user.role,
          profileImage: user.profilePicture ?? null,
          accessToken,
        };
      },
    }),
  ],

  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        const signedIn = user as typeof user & {
          role: string;
          profileImage: string | null;
          accessToken: string;
        };
        return {
          ...token,
          id: signedIn.id,
          name: signedIn.name,
          email: signedIn.email,
          role: signedIn.role,
          profileImage: signedIn.profileImage,
          accessToken: signedIn.accessToken,
          accessTokenExpires: getTokenExpiry(signedIn.accessToken),
          error: undefined,
        };
      }
      if (Date.now() < (token.accessTokenExpires as number)) return token;
      // No refresh flow yet: an expired backend token ends the session.
      return { ...token, accessToken: "", error: "SessionExpired" };
    },

    async session({ session, token }) {
      return {
        ...session,
        user: {
          id: token.id as string,
          name: token.name,
          email: token.email,
          role: token.role as string,
          profileImage: (token.profileImage as string | null) ?? null,
        },
        accessToken: token.error ? "" : (token.accessToken as string),
        error: token.error as string | undefined,
      };
    },
  },
};
