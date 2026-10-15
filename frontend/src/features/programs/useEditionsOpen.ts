import { useEffect, useState } from "react";

/**
 * Whether a programme (Férias Desportivas, Colónias) has an edition open for enrolment.
 * null while loading; a failed request counts as closed.
 */
export function useEditionsOpen(
	fetchOpenEditions: () => Promise<readonly unknown[]>,
): boolean | null {
	const [open, setOpen] = useState<boolean | null>(null);

	useEffect(() => {
		let cancelled = false;
		fetchOpenEditions()
			.then((editions) => {
				if (!cancelled) setOpen(editions.length > 0);
			})
			.catch(() => {
				if (!cancelled) setOpen(false);
			});
		return () => {
			cancelled = true;
		};
	}, [fetchOpenEditions]);

	return open;
}
