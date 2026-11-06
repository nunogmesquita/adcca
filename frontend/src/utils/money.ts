const CENTS = new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" });
const WHOLE = new Intl.NumberFormat("pt-PT", {
	style: "currency",
	currency: "EUR",
	maximumFractionDigits: 0,
});

/** Every amount the app shows, one way: "25,20 €". */
export function money(value: number): string {
	return CENTS.format(value);
}

/** Whole euros, for headline figures: "1502 €". */
export function wholeMoney(value: number): string {
	return WHOLE.format(Math.round(value));
}
