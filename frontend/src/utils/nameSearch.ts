import { foldText } from "./foldText";

/** The words of a search, a name or an email, lower-case and without accents; "@" and "." split them. */
export function searchWords(text: string): string[] {
	return foldText(text)
		.split(/[^\p{L}\p{N}]+/u)
		.filter(Boolean);
}

/** Whether each query word starts a different word of the text, so one word can't count twice. */
function wordsMatch(query: readonly string[], text: readonly string[]): boolean {
	const used = new Set<number>();
	const place = (i: number): boolean => {
		if (i === query.length) return true;
		const word = query[i] as string;
		for (let j = 0; j < text.length; j++) {
			if (used.has(j) || !(text[j] as string).startsWith(word)) continue;
			used.add(j);
			if (place(i + 1)) return true;
			used.delete(j);
		}
		return false;
	};
	return place(0);
}

/**
 * Whether one of [texts] holds every word of [query] at the start of its own word, in any order
 * and with or without accents: "nuno mesq" finds "Nuno Henrique Mesquita". A blank query matches
 * everything.
 */
export function matchesSearch(query: string, ...texts: (string | null | undefined)[]): boolean {
	const words = searchWords(query);
	if (words.length === 0) return true;
	return texts.some((text) => !!text && wordsMatch(words, searchWords(text)));
}
