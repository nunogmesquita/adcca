import { useEffect } from "react";
import { useAsync } from "@/hooks/useAsync";
import type { Paperwork } from "./paperwork";

/**
 * Where an athlete's EMD or Modelo 2 stands: null while it loads, or when it does not apply. That
 * depends on their activities, so a page that changes those raises [changes] to read it again.
 */
export function usePaperwork<S extends string>(
	paperwork: Paperwork<S>,
	athleteId: string,
	changes = 0,
) {
	const { data, error, setData, refresh } = useAsync(
		() => paperwork.load(athleteId),
		[paperwork, athleteId],
	);

	useEffect(() => {
		if (changes > 0) refresh();
	}, [changes, refresh]);

	/** Shows the new state at once. When it can't be saved it goes back to the old one, and throws. */
	async function pick(status: S): Promise<void> {
		if (!data) return;
		setData({ ...data, status });
		try {
			setData(await paperwork.save(athleteId, status));
		} catch (err) {
			setData(data);
			throw err;
		}
	}

	return { state: data?.applies ? data : null, error, pick };
}
