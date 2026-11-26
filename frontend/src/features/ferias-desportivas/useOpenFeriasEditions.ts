import { useEffect, useState } from "react";
import {
	type FeriasDesportivasEdition,
	fetchOpenFeriasDesportivasEditions,
} from "@/api/feriasDesportivas";

/** The editions open for sign-up; empty while loading and when the request fails. */
export function useOpenFeriasEditions(): FeriasDesportivasEdition[] {
	const [editions, setEditions] = useState<FeriasDesportivasEdition[]>([]);
	useEffect(() => {
		let cancelled = false;
		fetchOpenFeriasDesportivasEditions()
			.then((result) => {
				if (!cancelled) setEditions(result);
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	}, []);
	return editions;
}
