import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { t } from "@/i18n";
import { ICONS, Icon } from "./Icon";

const EVENT = "adcca:success";
const VISIBLE_MS = 3000;

/** Confirms a save with a short message at the bottom; defaults to "Alterações guardadas". */
export function showSuccess(message: string = t("common.saved")): void {
	window.dispatchEvent(new CustomEvent<string>(EVENT, { detail: message }));
}

/**
 * Mounted once in the portal shell beside ErrorToast. Any screen confirms a save by calling
 * showSuccess(), so every portal says it the same way.
 */
export function SuccessToast() {
	const [shown, setShown] = useState<{ message: string; id: number } | null>(null);

	useEffect(() => {
		const onSuccess = (event: Event) => {
			setShown({ message: (event as CustomEvent<string>).detail, id: Date.now() });
		};
		window.addEventListener(EVENT, onSuccess);
		return () => window.removeEventListener(EVENT, onSuccess);
	}, []);

	useEffect(() => {
		if (!shown) return;
		const timer = setTimeout(() => setShown(null), VISIBLE_MS);
		return () => clearTimeout(timer);
	}, [shown]);

	if (!shown) return null;

	// Above the phone tab bar, like ErrorToast; bottom right from md.
	return createPortal(
		<div
			key={shown.id}
			role="status"
			className="pointer-events-none fixed inset-x-4 bottom-20 z-[60] flex items-center gap-2.5 rounded-lg bg-navy-panel px-4 py-3 text-sm font-semibold text-white shadow-lg md:inset-x-auto md:right-6 md:bottom-6 md:w-auto md:max-w-md"
		>
			<Icon name={ICONS.success} className="text-status-success-on-navy" />
			{shown.message}
		</div>,
		document.body,
	);
}
