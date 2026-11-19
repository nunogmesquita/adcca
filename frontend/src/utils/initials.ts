/**
 * Returns the uppercase initials of a person's first and last name.
 * "João Silva Santos" -> "JS", "Maria" -> "M", "" -> "".
 */
export function initials(name: string): string {
	const parts = name.trim().split(/\s+/).filter(Boolean);
	const first = parts[0]?.charAt(0) ?? "";
	const last = parts.length > 1 ? (parts.at(-1)?.charAt(0) ?? "") : "";
	return (first + last).toUpperCase();
}
