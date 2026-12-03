import { NextRequest, NextResponse } from "next/server";
import { getViewer } from "@/lib/access";
import { connectClickUp, exchangeCode } from "@/lib/clickup";

export const dynamic = "force-dynamic";

/** Volta do ClickUp: confere o `state`, troca o código pelo token e guarda a conexão. */
export async function GET(req: NextRequest) {
  const back = (result: "ok" | "erro") => {
    const res = NextResponse.redirect(new URL(`/projetos?clickup=${result}`, req.nextUrl.origin));
    res.cookies.set("clickup_state", "", { path: "/api/clickup", maxAge: 0 });
    return res;
  };
  const viewer = await getViewer();
  if (!viewer) return NextResponse.redirect(new URL("/login", req.nextUrl.origin));
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  if (!code || !state || state !== req.cookies.get("clickup_state")?.value) return back("erro");
  try {
    await connectClickUp(viewer.email, await exchangeCode(code), "oauth");
    return back("ok");
  } catch (e) {
    console.error("clickup callback", e);
    return back("erro");
  }
}
