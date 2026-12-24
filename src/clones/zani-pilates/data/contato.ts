// Contact data for the Zani Pilates clone — the one place to re-skin the
// WhatsApp CTAs. The original's number is a demo placeholder (51 99999-0000).
// Every wa.me link on the page is `waLink(<message>)`; encodeURIComponent
// reproduces the original's percent-encoding byte for byte.

export const whatsappNumber = "5551999990000";

export function waLink(message: string): string {
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export const msg = {
  hello: "Olá, vim pelo site da Zani Pilates",
  heroTrial: "Olá, vim pelo site da Zani Pilates e quero agendar uma aula experimental",
  trial: "Quero agendar minha aula experimental",
  plan1: "Quero o plano 1x por semana",
  plan2: "Quero o plano 2x por semana",
  plan3: "Quero o plano 3x por semana",
} as const;
