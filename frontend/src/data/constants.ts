export const SCHOOL_YEARS = [
	{ key: "VERDINHOS", label: "Verdinhos" },
	{ key: "VERDES", label: "Verdes" },
	{ key: "LARANJAS", label: "Laranjas" },
	{ key: "AMARELOS", label: "Amarelos" },
	{ key: "AZUIS", label: "Azuis" },
	{ key: "VERMELHOS", label: "Vermelhos" },
	{ key: "ANO_1", label: "1.º Ano" },
	{ key: "ANO_2", label: "2.º Ano" },
	{ key: "ANO_3", label: "3.º Ano" },
	{ key: "ANO_4", label: "4.º Ano" },
	{ key: "ANO_5", label: "5.º Ano" },
	{ key: "ANO_6", label: "6.º Ano" },
	{ key: "ANO_7", label: "7.º Ano" },
	{ key: "ANO_8", label: "8.º Ano" },
	{ key: "ANO_9", label: "9.º Ano" },
	{ key: "ANO_10", label: "10.º Ano" },
	{ key: "ANO_11", label: "11.º Ano" },
	{ key: "ANO_12", label: "12.º Ano" },
	{ key: "ANO_FAC_1", label: "1.º Ano Faculdade" },
] as const;

export const RELATIONS = [
	{ key: "PAI", label: "Pai" },
	{ key: "MAE", label: "Mãe" },
	{ key: "TUTOR", label: "Tutor/a legal" },
	{ key: "OUTRO", label: "Outro" },
] as const;

export const GENDERS = [
	{ key: "M", label: "Masculino" },
	{ key: "F", label: "Feminino" },
] as const;

export const WEEKDAYS = [
	{ key: "MONDAY", label: "Segunda-feira", shortLabel: "Segunda" },
	{ key: "TUESDAY", label: "Terça-feira", shortLabel: "Terça" },
	{ key: "WEDNESDAY", label: "Quarta-feira", shortLabel: "Quarta" },
	{ key: "THURSDAY", label: "Quinta-feira", shortLabel: "Quinta" },
	{ key: "FRIDAY", label: "Sexta-feira", shortLabel: "Sexta" },
] as const;

// --- Label lookup helpers ---

export const weekdayLabel = (key: string) => WEEKDAYS.find((w) => w.key === key)?.label ?? key;
export const weekdayShortLabel = (key: string) =>
	WEEKDAYS.find((w) => w.key === key)?.shortLabel ?? key;
export const schoolYearLabel = (key: string) =>
	SCHOOL_YEARS.find((s) => s.key === key)?.label ?? key;
