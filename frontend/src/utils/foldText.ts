/** The same letters without their accents: "Iniciação" becomes "Iniciacao". */
export function withoutAccents(text: string): string {
	return text.normalize("NFD").replace(/\p{M}/gu, "");
}

/** Lower case and without accents, so "Joao" finds "João". */
export function foldText(text: string): string {
	return withoutAccents(text).toLowerCase();
}

/** Lower case without accents or extra spaces: the same name however it was typed. */
export function normalizeName(name: string): string {
	return foldText(name).trim().replace(/\s+/g, " ");
}
