import { useEffect } from "react";

/** Names the browser tab after the page; the site's own title comes back when the page closes. */
export function useDocumentTitle(title: string | undefined): void {
	useEffect(() => {
		if (!title) return;
		const previous = document.title;
		document.title = `${title} - ADCCA`;
		return () => {
			document.title = previous;
		};
	}, [title]);
}
