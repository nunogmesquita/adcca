/** The quarter of the year someone was born in (1-4), from a YYYY-MM-DD date. */
export function birthQuarter(birthDate: string): number {
	const month = Number(birthDate.split("-")[1]);
	return Math.ceil(month / 3);
}

/** T1 to T4, as the club's squads read it. */
export const birthQuarterLabel = (birthDate: string): string => `T${birthQuarter(birthDate)}`;
