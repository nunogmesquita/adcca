import { useEffect, useState } from "react";
import { fetchShopArticles } from "@/api/shop";

const KEY = "adcca:loja";

let known: boolean | null = null;
let asking: Promise<boolean> | null = null;

function lastKnown(): boolean {
	try {
		return localStorage.getItem(KEY) === "1";
	} catch {
		return false;
	}
}

function ask(): Promise<boolean> {
	asking ??= fetchShopArticles().then(
		(articles) => {
			known = articles.length > 0;
			try {
				localStorage.setItem(KEY, known ? "1" : "0");
			} catch {
				// Only saves the menu from jumping on the next visit.
			}
			return known;
		},
		() => {
			// Not remembered: the next page asks again.
			asking = null;
			return lastKnown();
		},
	);
	return asking;
}

/**
 * Whether the Loja has anything on sale, which is when its tab shows. Asked once per visit; until
 * then it is what the last visit found, so the menu doesn't change under the visitor's eyes.
 */
export function useShopOpen(): boolean {
	const [open, setOpen] = useState(() => known ?? lastKnown());

	useEffect(() => {
		let current = true;
		void ask().then((answer) => current && setOpen(answer));
		return () => {
			current = false;
		};
	}, []);

	return open;
}
