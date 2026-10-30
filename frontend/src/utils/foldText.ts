/** Lower case and without accents, so "Joao" finds "João". */
export function foldText(text: string): string {
	return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}
