export const SITE_NAME = "Dartfy";
export const SITE_TAGLINE =
  "Organize o Meet, chame a galera pelo WhatsApp e todos ganham uma cortesia no bar!";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://dartfy.netlify.app").replace(
  /\/+$/,
  "",
);

export const PRICING = {
  baseCents: 499, // R$ 4,99
  includedPeople: 5,
  extraPersonCents: 99, // R$ 0,99 por pessoa adicional
} as const;
