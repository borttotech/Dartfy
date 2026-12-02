import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    "/",
    "/entrar",
    "/cadastro",
    "/convite",
    "/como-funciona",
    "/criar/:path*",
    "/eventos/:path*",
    "/perfil/:path*",
    "/estabelecimento/:path*",
    "/embaixador/:path*",
  ],
};
