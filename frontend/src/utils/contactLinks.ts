/** "tel:" link for a displayed phone number, e.g. "+351 915 448 873" -> "tel:+351915448873". */
export function telUrl(phone: string): string {
	return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

/** WhatsApp chat link for a phone number, optionally with a pre-filled message. */
export function whatsAppUrl(phone: string, message?: string): string {
	const base = `https://wa.me/${phone.replace(/\D/g, "")}`;
	return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}
