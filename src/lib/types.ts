export type SexoTipo = "Masculino" | "Feminino" | "Outro";
export type UsuarioStatus = "Normal" | "Embaixador" | "Estabelecimento";
export type EstabelecimentoTipo = "Bar" | "Restaurante" | "Balada" | "Cafeteria";

export const ESTABELECIMENTO_TIPOS: EstabelecimentoTipo[] = [
  "Bar",
  "Restaurante",
  "Balada",
  "Cafeteria",
];

export const SEXO_OPCOES: SexoTipo[] = ["Masculino", "Feminino", "Outro"];

export interface UserProfile {
  id: string;
  nome: string;
  whatsapp: string;
  sexo: SexoTipo | null;
  data_nascimento: string | null;
  foto_url: string | null;
  status: UsuarioStatus;
  estabelecimento_id: string | null;
  email: string | null;
  cpf: string | null;
  cidade: string | null;
  uf: string | null;
  preferencias: string[];
  onboarded: boolean;
  created_at: string;
}

export interface Cortesia {
  id: string;
  estabelecimento_id: string;
  descricao: string;
  condicao: string;
  foto_url: string | null;
  ativa: boolean;
}

export interface Estabelecimento {
  id: string;
  nome: string;
  logo_url?: string | null;
  cnpj: string;
  nome_contato: string;
  whatsapp: string;
  endereco: string;
  bairro: string;
  cidade: string;
  uf: string;
  redes_sociais: string[];
  tipo: EstabelecimentoTipo;
  embaixador_id: string | null;
  ativo: boolean;
  cortesias?: Cortesia[];
}

export interface EventoConvidado {
  id: string;
  evento_id: string;
  user_id: string;
  is_host: boolean;
  confirmado_em: string;
  qr_token: string;
  qr_usado: boolean;
  qr_usado_em: string | null;
  qr_validado_por: string | null;
  user?: Pick<UserProfile, "id" | "nome" | "whatsapp" | "foto_url">;
}

export interface Evento {
  id: string;
  host_id: string;
  estabelecimento_id: string;
  data: string; // YYYY-MM-DD
  hora: string; // HH:MM:SS
  invite_code: string;
  pago: boolean;
  feito: boolean;
  nota: number | null;
  valor_centavos: number | null;
  mp_payment_id: string | null;
  pix_copia_cola: string | null;
  pix_qr_base64: string | null;
  pago_em: string | null;
  created_at: string;
  estabelecimento?: Estabelecimento;
  host?: Pick<UserProfile, "id" | "nome" | "foto_url">;
  convidados?: EventoConvidado[];
}

export interface PublicInviteData {
  id: string;
  invite_code: string;
  data: string;
  hora: string;
  pago: boolean;
  feito: boolean;
  host: {
    id: string;
    nome: string;
    foto_url: string | null;
  };
  estabelecimento: {
    id: string;
    nome: string;
    logo_url?: string | null;
    tipo: EstabelecimentoTipo;
    endereco: string;
    bairro: string;
    cidade: string;
    uf: string;
    redes_sociais: string[];
  };
  cortesias: Array<{
    id: string;
    descricao: string;
    condicao: string;
    foto_url: string | null;
  }>;
  convidados: Array<{
    id: string;
    user_id: string;
    nome: string;
    foto_url: string | null;
    is_host: boolean;
    confirmado_em: string;
  }>;
}
