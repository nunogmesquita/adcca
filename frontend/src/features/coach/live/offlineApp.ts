const SCOPE = "/treinador";

function addHeadLink(rel: string, href: string) {
	if (document.head.querySelector(`link[rel="${rel}"]`)) return;
	const link = document.createElement("link");
	link.rel = rel;
	link.href = href;
	document.head.append(link);
}

/**
 * Saves the coach panel on this device, so it opens with no network. Only the coach panel does
 * this: public visitors neither download the app nor get offered to install it.
 */
export function registerOfflineApp(): void {
	if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
	addHeadLink("manifest", "/treinador.webmanifest");
	addHeadLink("apple-touch-icon", "/images/app-icon-192.png");
	navigator.serviceWorker.register("/sw.js", { scope: SCOPE }).catch(() => undefined);
}

/** Whether the app is saved on this device and would open with no network. */
export async function isAppSaved(): Promise<boolean> {
	if (!("serviceWorker" in navigator)) return false;
	const registration = await navigator.serviceWorker.getRegistration(SCOPE).catch(() => undefined);
	return Boolean(registration?.active);
}

/** Asks the browser not to clear what is saved here when the device runs short of space. */
export async function keepStorage(): Promise<void> {
	await navigator.storage?.persist?.().catch(() => undefined);
}

/** An iPhone or an iPad. */
export function isAppleMobile(): boolean {
	const { userAgent, maxTouchPoints } = navigator;
	// iPadOS calls itself a Mac: the touch screen gives it away.
	return /iPad|iPhone/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

/** On an iPad or iPhone in the browser, where Safari clears saved data unless it is on the home screen. */
export function shouldAddToHomeScreen(): boolean {
	return isAppleMobile() && !window.matchMedia("(display-mode: standalone)").matches;
}
