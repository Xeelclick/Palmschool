/**
 * Admin contact config.
 * Set this to your WhatsApp number in INTERNATIONAL format, digits only,
 * including country code but no "+", spaces, or dashes.
 * Example: Nigeria → 2348012345678
 */
export const ADMIN_WHATSAPP_NUMBER = '2348148467336';

const DEFAULT_MESSAGE = "Hello! I'd like to share feedback about School Manager.";

/** Build a wa.me chat link for the admin. */
export function whatsappLink(message: string = DEFAULT_MESSAGE): string {
  const number = ADMIN_WHATSAPP_NUMBER.replace(/\D/g, '');
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

export const adminWhatsappConfigured = () => ADMIN_WHATSAPP_NUMBER.replace(/\D/g, '').length >= 10;
