import { useAsync } from "@/hooks/useAsync";
import type { Paperwork } from "./paperwork";

/** Where an athlete's EMD or Modelo 2 stands: null while it loads, or when it does not apply. */
export function usePaperwork<S extends string>(paperwork: Paperwork<S>, athleteId: string) {
	const { data, error, setData } = useAsync(
		() => paperwork.load(athleteId),
		[paperwork, athleteId],
	);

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
