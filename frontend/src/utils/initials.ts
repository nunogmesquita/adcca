/**
 * Returns up to two uppercase initials from a person's name.
 * "João Silva Santos" -> "JS", "Maria" -> "M", "" -> "".
 */
export function initials(name: string): string {
	return name
		.split(" ")
		.filter((p) => p.length > 0)
		.slice(0, 2)
		.map((p) => p[0])
		.join("")
		.toUpperCase();
}
