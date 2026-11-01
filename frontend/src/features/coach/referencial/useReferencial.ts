import { useEffect, useState } from "react";
import { fetchReferencial, type Referencial } from "@/api/coachReferencial";

let cached: Promise<Referencial> | null = null;

/** The Referencial, fetched once: it only changes with a release. Null until loaded or if it fails. */
export function useReferencial(): Referencial | null {
	const [referencial, setReferencial] = useState<Referencial | null>(null);

	useEffect(() => {
		let cancelled = false;
		cached ??= fetchReferencial().catch((err) => {
			cached = null;
			throw err;
		});
		cached.then((loaded) => !cancelled && setReferencial(loaded)).catch(() => undefined);
		return () => {
			cancelled = true;
		};
	}, []);

	return referencial;
}
