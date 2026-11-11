const CENTS = new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" });
const WHOLE = new Intl.NumberFormat("pt-PT", {
	style: "currency",
	currency: "EUR",
	maximumFractionDigits: 0,
});

/** Intl writes a hyphen for negatives; a credit reads better with a true minus sign. */
const withMinus = (text: string) => text.replace(/^-/, "\u2212");

/** Every amount the app shows, one way: "25,20 €", and a credit as "−12,00 €". */
export function money(value: number): string {
	return withMinus(CENTS.format(value));
}

/** Whole euros, for headline figures: "1502 €". */
export function wholeMoney(value: number): string {
	return withMinus(WHOLE.format(Math.round(value)));
}
