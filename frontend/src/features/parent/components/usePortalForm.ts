import { useState } from "react";
import { isPortalStale } from "@/api/parentPortal";

/**
 * A portal form over what the club has on record: the values typed, and what its EditDialog needs.
 * Once a save finds that the record changed meanwhile, Guardar stays off: only a reload helps.
 */
export function usePortalForm<T extends object>(onRecord: () => T) {
	const [initial] = useState(onRecord);
	const [form, setForm] = useState(initial);
	const [stale, setStale] = useState(false);

	return {
		form,
		change: (change: Partial<T>) => setForm((now) => ({ ...now, ...change })),
		/** Waits for the save; when it fails, the dialog still gets the error and says why. */
		saving: (request: Promise<unknown>) =>
			request.catch((error: unknown) => {
				setStale(isPortalStale(error));
				throw error;
			}),
		dialog: { dirty: JSON.stringify(form) !== JSON.stringify(initial), submitDisabled: stale },
	};
}
