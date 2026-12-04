/** Work to rest as a coach reads it: 4 min of work and 90 s of rest is 2,7:1. */
export function workRest(durationMinutes: number | null, restSeconds: number | null) {
	if (!durationMinutes || !restSeconds) return null;
	const ratio = (durationMinutes * 60) / restSeconds;
	return `${ratio.toLocaleString("pt-PT", { maximumFractionDigits: 1 })}:1`;
}
