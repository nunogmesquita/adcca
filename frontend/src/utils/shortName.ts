/** "Maria Ana da Silva Santos" becomes "Maria Santos"; one or two names are kept as they are. */
export function shortName(fullName: string): string {
	const parts = fullName.trim().split(/\s+/).filter(Boolean);
	return parts.length <= 2 ? parts.join(" ") : `${parts[0]} ${parts[parts.length - 1]}`;
}

/** "Maria Ana da Silva Santos" becomes "Maria". */
export function firstName(fullName: string): string {
	return fullName.trim().split(/\s+/)[0] ?? "";
}
