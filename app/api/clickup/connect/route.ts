import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getViewer } from "@/lib/access";
import { oauthConfigured } from "@/lib/clickup";

export const dynamic = "force-dynamic";

/** Leva a pessoa à tela de autorização do ClickUp. */
export async function GET(req: NextRequest) {
  const viewer = await getViewer();
  if (!viewer) return NextResponse.redirect(new URL("/login", req.nextUrl.origin));
  if (!oauthConfigured()) return NextResponse.redirect(new URL("/projetos?clickup=erro", req.nextUrl.origin));
  const state = randomBytes(16).toString("hex");
  const q = new URLSearchParams({ client_id: process.env.CLICKUP_CLIENT_ID!, redirect_uri: `${req.nextUrl.origin}/api/clickup/callback`, state });
  const res = NextResponse.redirect(`https://app.clickup.com/api?${q}`);
  res.cookies.set("clickup_state", state, { httpOnly: true, secure: req.nextUrl.protocol === "https:", sameSite: "lax", path: "/api/clickup", maxAge: 600 });
  return res;
}
