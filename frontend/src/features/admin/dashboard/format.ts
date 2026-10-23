const EUROS = new Intl.NumberFormat("pt-PT", {
	style: "currency",
	currency: "EUR",
	maximumFractionDigits: 0,
});

/** Whole euros, as the dashboard shows money at a glance: "1502 €". */
export function euros(amount: number): string {
	return EUROS.format(Math.round(amount));
}

/** "Quinta-feira, 22 de outubro". */
export function longDate(date: Date): string {
	const text = date.toLocaleDateString("pt-PT", {
		weekday: "long",
		day: "numeric",
		month: "long",
	});
	return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "sáb., 24 out." */
export function shortDate(date: Date): string {
	return date.toLocaleDateString("pt-PT", { weekday: "short", day: "numeric", month: "short" });
}
