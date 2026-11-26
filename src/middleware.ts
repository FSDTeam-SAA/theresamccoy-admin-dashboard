import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

// Every page except the sign-in screen requires an admin session.
export async function middleware(request: NextRequest) {
  const token = await getToken({
    req: request,
    cookieName: "next-auth.session-token-admin",
  });
  if (!token || token.error || token.role !== "admin") {
    const url = new URL("/signin", request.url);
    url.searchParams.set("callbackUrl", request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!signin|api/auth|_next/static|_next/image|images|favicon.ico).*)",
  ],
};
