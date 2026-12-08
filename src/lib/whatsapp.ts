/** Monta link do WhatsApp com telefone BR e mensagem opcional. */
export function whatsappUrl(telefone: string, mensagem?: string): string {
  const digits = telefone.replace(/\D/g, "");
  const withCountry =
    digits.startsWith("55") ? digits : digits.length >= 10 ? `55${digits}` : digits;
  const base = `https://wa.me/${withCountry}`;
  if (!mensagem) return base;
  return `${base}?text=${encodeURIComponent(mensagem)}`;
}

export function openWhatsApp(telefone: string, mensagem?: string): void {
  window.open(whatsappUrl(telefone, mensagem), "_blank", "noopener,noreferrer");
}
