/** The activities list, on [season] when one is given, so going back returns to that season. */
export function activitiesUrl(panelBase: string, season?: string | null): string {
	const base = `${panelBase}/atividades`;
	return season ? `${base}?${new URLSearchParams({ epoca: season })}` : base;
}
