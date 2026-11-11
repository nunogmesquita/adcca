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
