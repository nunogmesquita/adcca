import { useSyncExternalStore } from "react";
import type { ShopCartLine } from "@/api/shop";
import { addToCart, type Cart, parseCart, removeFromCart, setQuantity } from "./cart";

const KEY = "adcca:cart";
const listeners = new Set<() => void>();

let saved: string | null = null;
let cart: Cart = [];

function read(): string | null {
	try {
		return localStorage.getItem(KEY);
	} catch {
		// Storage is off (a private window): the cart lasts while the page is open.
		return saved;
	}
}

/** The same array until the saved cart changes, as useSyncExternalStore needs. */
function snapshot(): Cart {
	const current = read();
	if (current !== saved) {
		saved = current;
		cart = parseCart(current);
	}
	return cart;
}

function save(next: Cart) {
	cart = next;
	saved = JSON.stringify(next);
	try {
		localStorage.setItem(KEY, saved);
	} catch {
		// See read().
	}
	for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
	listeners.add(listener);
	// Another tab of the Loja changed it.
	window.addEventListener("storage", listener);
	return () => {
		listeners.delete(listener);
		window.removeEventListener("storage", listener);
	};
}

const actions = {
	add: (line: ShopCartLine) => save(addToCart(snapshot(), line)),
	setQuantity: (itemId: string, size: string | null, quantity: number) =>
		save(setQuantity(snapshot(), itemId, size, quantity)),
	remove: (itemId: string, size: string | null) => save(removeFromCart(snapshot(), itemId, size)),
	clear: () => save([]),
};

/** The buyer's cart, kept on this device and shared by the pages of the Loja. */
export function useCart(): { cart: Cart } & typeof actions {
	return { cart: useSyncExternalStore(subscribe, snapshot), ...actions };
}
