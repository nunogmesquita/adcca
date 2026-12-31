import type { SentActivity } from "@/api/enrollments";

/** "Futsal · Infantis". */
export const sentActivityName = ({ sport, level }: SentActivity) =>
	[sport, level].filter(Boolean).join(" · ");
