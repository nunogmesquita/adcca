export function formatDate(isoString: string | null): string {
	if (!isoString) return "—";
	const date = new Date(isoString);
	return date.toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function formatDateTime(isoString: string | null): string {
	if (!isoString) return "—";
	const date = new Date(isoString);
	return date.toLocaleDateString("pt-PT", {
		day: "2-digit",
		month: "2-digit",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});
}
