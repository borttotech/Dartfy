import "server-only";
import { createClient } from "@supabase/supabase-js";
import { DB_SCHEMA, SUPABASE_URL } from "./env";

/**
 * Cliente administrativo (service_role / secret key — ignora RLS).
 * Uso exclusivo no servidor: criação de usuário Auth via SmartLink,
 * gravação do Pix Mercado Pago e confirmação pelo Webhook.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!SUPABASE_URL || !key) {
    throw new Error("SUPABASE_SECRET_KEY não configurada no servidor.");
  }
  return createClient(SUPABASE_URL, key, {
    db: { schema: DB_SCHEMA },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
