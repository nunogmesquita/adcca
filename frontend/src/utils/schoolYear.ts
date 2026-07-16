const SCHOOL_YEAR_DISPLAY: Record<string, string> = {
	VERDINHOS: "Verdinhos",
	VERDES: "Verdes",
	LARANJAS: "Laranjas",
	AMARELOS: "Amarelos",
	AZUIS: "Azuis",
	VERMELHOS: "Vermelhos",
	ANO_1: "1.º Ano",
	ANO_2: "2.º Ano",
	ANO_3: "3.º Ano",
	ANO_4: "4.º Ano",
	ANO_5: "5.º Ano",
	ANO_6: "6.º Ano",
	ANO_7: "7.º Ano",
	ANO_8: "8.º Ano",
	ANO_9: "9.º Ano",
	ANO_10: "10.º Ano",
	ANO_11: "11.º Ano",
	ANO_12: "12.º Ano",
	ANO_FAC_1: "1.º Ano Faculdade",
};

export function formatSchoolYear(key: string | null | undefined): string {
	if (!key) return "";
	return SCHOOL_YEAR_DISPLAY[key] ?? key;
}

// Converts ISO date strings (YYYY-MM-DD or YYYY-MM-DDTHH:mm:ss...) to DD/MM/YYYY
export function formatDate(value: string | null | undefined): string {
	if (!value) return "";
	const d = value.slice(0, 10).split("-");
	if (d.length !== 3) return value;
	return `${d[2]}/${d[1]}/${d[0]}`;
}
