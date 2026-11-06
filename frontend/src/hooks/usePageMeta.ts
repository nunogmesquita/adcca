import { useEffect } from "react";

interface PageMeta {
	/** The page's name; the tab reads "<title> - ADCCA". Left out, the site's own title stays. */
	readonly title?: string;
	/** One sentence for search results and link previews. Left out, the site's default stays. */
	readonly description?: string;
	/** Keeps the page out of search results (a missing page, a payment result). */
	readonly noindex?: boolean;
}

/**
 * Names the browser tab after the page and describes it to search engines. Everything goes back
 * to the site's defaults (index.html) when the page closes, so pages don't leak into each other.
 */
export function usePageMeta({ title, description, noindex = false }: PageMeta): void {
	useEffect(() => {
		const restore: (() => void)[] = [];
		if (title) {
			const previous = document.title;
			document.title = `${title} - ADCCA`;
			restore.push(() => {
				document.title = previous;
			});
			restore.push(setMeta("property", "og:title", document.title));
		}
		if (description) {
			restore.push(setMeta("name", "description", description));
			restore.push(setMeta("property", "og:description", description));
		}
		if (noindex) restore.push(setMeta("name", "robots", "noindex"));
		return () => {
			for (const undo of restore.reverse()) undo();
		};
	}, [title, description, noindex]);
}

/** Sets one meta tag, creating it if index.html has none, and returns how to put it back. */
function setMeta(attribute: "name" | "property", key: string, content: string): () => void {
	const existing = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
	const tag = existing ?? document.createElement("meta");
	const previous = tag.content;
	if (!existing) {
		tag.setAttribute(attribute, key);
		document.head.appendChild(tag);
	}
	tag.content = content;
	return () => {
		if (existing) tag.content = previous;
		else tag.remove();
	};
}
