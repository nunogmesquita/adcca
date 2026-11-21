import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ApiError } from "@/api/http";
import { t } from "@/i18n";
import { Alert } from "./Alert";
import { Icon } from "./Icon";

const VISIBLE_MS = 8000;

/** fetch rejects with a TypeError when the request never reached the server. */
const NETWORK_FAILURE = /^(failed to fetch|load failed|networkerror when attempting to fetch)/i;

/** What to tell the user about a rejection, or null when it is not a failed request. */
export function failedRequestMessage(reason: unknown): string | null {
	if (reason instanceof ApiError) {
		return reason.status === 401 ? null : reason.message; // a 401 is already redirecting to login
	}
	if (reason instanceof TypeError && NETWORK_FAILURE.test(reason.message)) {
		return t("common.networkError");
	}
	return null;
}

const REPORTED = "adcca:request-failed";

/**
 * Shows a failed request in the global toast. For loads with no error spot of their own (the
 * options of a dropdown, a refresh after saving), so the failure is said rather than swallowed:
 * `fetchSports().then(setSports).catch(reportRequestFailure)`.
 */
export function reportRequestFailure(reason: unknown): void {
	window.dispatchEvent(new CustomEvent(REPORTED, { detail: reason }));
}

/**
 * The last line of defence: a request that fails with nothing handling it would otherwise be lost
 * without a word. Screens that show their own error catch it, so they never reach this toast.
 */
export function ErrorToast() {
	const [failure, setFailure] = useState<{ message: string } | null>(null);

	useEffect(() => {
		const show = (reason: unknown) => {
			const message = failedRequestMessage(reason);
			if (message) setFailure({ message });
		};
		const onRejection = (event: PromiseRejectionEvent) => show(event.reason);
		const onReported = (event: Event) => show((event as CustomEvent).detail);
		window.addEventListener("unhandledrejection", onRejection);
		window.addEventListener(REPORTED, onReported);
		return () => {
			window.removeEventListener("unhandledrejection", onRejection);
			window.removeEventListener(REPORTED, onReported);
		};
	}, []);

	useEffect(() => {
		if (!failure) return;
		const timer = setTimeout(() => setFailure(null), VISIBLE_MS);
		return () => clearTimeout(timer);
	}, [failure]);

	if (!failure) return null;

	// Above dialogs, in body so it stays clickable while a modal blocks the page behind it. Stopping
	// pointerdown keeps a click here from counting as a click outside that modal.
	return createPortal(
		<div
			className="pointer-events-auto fixed inset-x-4 bottom-20 z-[60] md:inset-x-auto md:right-6 md:bottom-6 md:w-full md:max-w-md"
			onPointerDown={(e) => e.stopPropagation()}
		>
			<Alert
				className="shadow-lg"
				action={
					<button
						type="button"
						onClick={() => setFailure(null)}
						aria-label={t("common.close")}
						className="flex cursor-pointer"
					>
						<Icon name="close" />
					</button>
				}
			>
				{failure.message}
			</Alert>
		</div>,
		document.body,
	);
}
