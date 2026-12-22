import { NextRequest } from "next/server";
import { handlers } from "@/lib/auth";
import { withBasePath } from "@/lib/base-path";

type AuthContext = { params: Promise<{ nextauth: string[] }> };

// Auth.js parses the action from the public URL. Next.js can strip the
// deployment prefix before calling the route handler.
async function authRequest(request: NextRequest, context: AuthContext) {
  const { nextauth } = await context.params;
  const url = new URL(request.url);
  url.pathname = withBasePath("/api/auth/") + nextauth.map(encodeURIComponent).join("/");
  return new NextRequest(new Request(url, request));
}

export async function GET(request: NextRequest, context: AuthContext) {
  return handlers.GET(await authRequest(request, context));
}

export async function POST(request: NextRequest, context: AuthContext) {
  return handlers.POST(await authRequest(request, context));
}
