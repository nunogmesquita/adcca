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

export const SPORTS = [
	{ key: "FUTSAL", label: "Futsal" },
	{ key: "VOLEIBOL", label: "Voleibol" },
	{ key: "XADREZ", label: "Xadrez" },
	{ key: "DANCA_CRIATIVA", label: "Dança Criativa" },
	{ key: "GINASTICA", label: "Ginástica" },
	{ key: "ADAPT_MEIO_AQUATICO", label: "Adaptação ao Meio Aquático" },
	{ key: "PATINAGEM", label: "Patinagem" },
	{ key: "TENIS", label: "Ténis" },
	{ key: "KARATE", label: "Karaté" },
] as const;

export const LOCATIONS = [
	{ key: "PAVILHAO", label: "Pavilhão" },
	{ key: "GINASIO_PEQUENO", label: "Ginásio Pequeno" },
	{ key: "CAMPO_DA_RAMPA", label: "Campo da Rampa" },
	{ key: "BOSQUE", label: "Bosque" },
	{ key: "SALA_ADCCA", label: "Sala ADCCA" },
	{ key: "SALA_XADREZ", label: "Sala Xadrez" },
	{ key: "PISCINA_DAS_TERMAS", label: "Piscina das Termas" },
] as const;

export const PROGRAMS = [
	{ key: "REGULAR", label: "Regular" },
	{ key: "HOOPI", label: "Hoopi" },
] as const;

export const WEEKDAYS = [
	{ key: "MONDAY", label: "Segunda-feira" },
	{ key: "TUESDAY", label: "Terça-feira" },
	{ key: "WEDNESDAY", label: "Quarta-feira" },
	{ key: "THURSDAY", label: "Quinta-feira" },
	{ key: "FRIDAY", label: "Sexta-feira" },
] as const;

// --- Label lookup helpers ---

export const sportLabel = (key: string) => SPORTS.find((s) => s.key === key)?.label ?? key;
export const locationLabel = (key: string) => LOCATIONS.find((l) => l.key === key)?.label ?? key;
export const programLabel = (key: string) => PROGRAMS.find((p) => p.key === key)?.label ?? key;
export const weekdayLabel = (key: string) => WEEKDAYS.find((w) => w.key === key)?.label ?? key;
export const schoolYearLabel = (key: string) =>
	SCHOOL_YEARS.find((s) => s.key === key)?.label ?? key;
