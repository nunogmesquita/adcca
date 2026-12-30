import { fetchReferencial, type Referencial } from "@/api/coachReferencial";
import { sharedRequest, useSharedRequest } from "@/hooks/useSharedRequest";

const referencial = sharedRequest(() => fetchReferencial());

/** The Referencial, which only changes with a release. Null until loaded or if it fails. */
export function useReferencial(): Referencial | null {
	return useSharedRequest(referencial).data;
}
