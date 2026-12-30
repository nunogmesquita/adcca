import { fetchSchedulesContent, type SchedulesContentResponse } from "@/api/client";
import { sharedRequest, useSharedRequest } from "./useSharedRequest";

/** Shown until the club's own arrives, and if it can't be read. */
const FALLBACK: SchedulesContentResponse = {
	siblingDiscount: 20,
	multiActivityDiscount: 20,
	infoItems: ["Adapt. Meio Aquático — Bebés: Obrigatória a presença de um adulto na piscina."],
};

const schedulesContent = sharedRequest(() => fetchSchedulesContent());

/** What the club writes on the schedules page: the discount percentages and the notes. */
export function useSchedulesContent() {
	const { data, loading } = useSharedRequest(schedulesContent);
	return { content: data ?? FALLBACK, loading };
}
