import { useAsync } from "./useAsync";

export interface SharedRequest<T> {
	/** The answer, asking for it the first time. */
	readonly load: () => Promise<T>;
	/** The answer if it has already arrived. */
	readonly known: () => T | null;
}

/** A request made once a visit, whoever asks. A failed one is not kept: the next to ask tries again. */
export function sharedRequest<T>(fetch: () => Promise<T>): SharedRequest<T> {
	let answer: T | null = null;
	let asking: Promise<T> | null = null;
	return {
		known: () => answer,
		load() {
			asking ??= fetch().then(
				(loaded) => {
					answer = loaded;
					return loaded;
				},
				(error: unknown) => {
					asking = null;
					throw error;
				},
			);
			return asking;
		},
	};
}

/** What a shared request answered: null while it loads or if it failed. */
export function useSharedRequest<T>({ load, known }: SharedRequest<T>) {
	const { data, status } = useAsync(load, [load]);
	const answer = data ?? known();
	return { data: answer, loading: answer === null && status === "loading" };
}
