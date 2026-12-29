import { fetchShopArticles } from "@/api/shop";
import { sharedRequest, useSharedRequest } from "@/hooks/useSharedRequest";

const KEY = "adcca:loja";

const shopOpen = sharedRequest(async () => {
	const open = (await fetchShopArticles()).length > 0;
	try {
		localStorage.setItem(KEY, open ? "1" : "0");
	} catch {
		// Only saves the menu from jumping on the next visit.
	}
	return open;
});

function lastKnown(): boolean {
	try {
		return localStorage.getItem(KEY) === "1";
	} catch {
		return false;
	}
}

/**
 * Whether the Loja has anything on sale, which is when its tab shows. Asked once per visit; until
 * then it is what the last visit found, so the menu doesn't change under the visitor's eyes.
 */
export function useShopOpen(): boolean {
	return useSharedRequest(shopOpen).data ?? lastKnown();
}
