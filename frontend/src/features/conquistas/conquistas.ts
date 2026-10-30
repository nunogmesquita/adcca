import type { ModalidadeKey } from "@/features/modalidades/modalidades";

export const CONQUISTAS_PATH = "/modalidades/conquistas";

export type ConquistaSport = Extract<ModalidadeKey, "futsal" | "volleyball" | "chess">;

export interface ConquistaPhoto {
	readonly src: string;
	readonly alt: string;
}

interface ConquistaBase {
	readonly sport: ConquistaSport;
	/** Full name, as read in a list: "Campeão Distrital de Júniores". */
	readonly name: string;
}

export interface ConquistaTitle extends ConquistaBase {
	readonly tier: "title";
	readonly season: string;
	/** Banner line: "Campeão distrital". */
	readonly honour: string;
	readonly ageGroup: string;
	/** Set only when the title has its own page, i.e. a photo or the names of who won it. */
	readonly slug?: string;
	readonly summary?: string;
	readonly image?: ConquistaPhoto;
	readonly gallery?: readonly ConquistaPhoto[];
	readonly squad?: readonly string[];
	readonly staff?: readonly string[];
}

export interface ConquistaResult extends ConquistaBase {
	readonly tier: "final" | "participation";
	/** Leave out when the club has not confirmed it. */
	readonly season?: string;
}

export type Conquista = ConquistaTitle | ConquistaResult;

/** The club's results. Only tier "title" earns a banner. */
export const CONQUISTAS: readonly Conquista[] = [
	{
		sport: "futsal",
		tier: "title",
		name: "Campeão Distrital de Júniores",
		season: "2024/2025",
		honour: "Campeão distrital",
		ageGroup: "Júniores",
	},
	{
		sport: "futsal",
		tier: "title",
		name: "Campeão Distrital de Iniciados",
		season: "2017/2018",
		honour: "Campeão distrital",
		ageGroup: "Iniciados",
	},
	{
		sport: "futsal",
		tier: "title",
		name: "Campeão Distrital de Iniciados",
		season: "2014/2015",
		honour: "Campeão distrital",
		ageGroup: "Iniciados",
	},
	{
		sport: "futsal",
		tier: "final",
		name: "Fase final do Campeonato Nacional de Iniciados",
		season: "2017/2018",
	},
	{ sport: "futsal", tier: "final", name: "Final da Taça de Júniores", season: "2014/2015" },
	{ sport: "volleyball", tier: "participation", name: "Torneio da Cidade do Funchal" },
	{ sport: "volleyball", tier: "participation", name: "AMB Volleyball Cup" },
	{
		sport: "volleyball",
		tier: "participation",
		name: "Jogos Internacionais da Festa das Famílias do Colégio São João de Brito",
	},
	{ sport: "chess", tier: "participation", name: "Torneios de desporto escolar" },
	{
		sport: "chess",
		tier: "participation",
		name: "Competições organizadas pelos colégios da Companhia de Jesus",
	},
];

export function isTitle(conquista: Conquista): conquista is ConquistaTitle {
	return conquista.tier === "title";
}

function newestFirst<T extends Conquista>(list: readonly T[]): T[] {
	return [...list].sort((a, b) => (b.season ?? "").localeCompare(a.season ?? ""));
}

/** Every title, newest first. */
export function titlesOf(list: readonly Conquista[] = CONQUISTAS): ConquistaTitle[] {
	return newestFirst(list.filter(isTitle));
}

/** One sport's results of one tier, newest first. */
export function resultsOf(
	sport: ConquistaSport,
	tier: Conquista["tier"],
	list: readonly Conquista[] = CONQUISTAS,
): Conquista[] {
	return newestFirst(list.filter((c) => c.sport === sport && c.tier === tier));
}

/** Sports with results, the most titles first; ties keep the order of the list. */
export function sportsWithResults(list: readonly Conquista[] = CONQUISTAS): ConquistaSport[] {
	const sports = [...new Set(list.map((c) => c.sport))];
	const titles = (sport: ConquistaSport) => resultsOf(sport, "title", list).length;
	return sports.sort((a, b) => titles(b) - titles(a));
}

/** The earliest season on record, e.g. for "desde 2014/2015". */
export function firstSeason(list: readonly Conquista[] = CONQUISTAS): string | undefined {
	return list
		.flatMap((c) => c.season ?? [])
		.sort()
		.at(0);
}

export function findTitle(
	slug: string | undefined,
	list: readonly Conquista[] = CONQUISTAS,
): ConquistaTitle | undefined {
	return slug ? titlesOf(list).find((title) => title.slug === slug) : undefined;
}

/** The titles with their own page either side of this one: previous is older, next is newer. */
export function neighbouringTitles(
	title: ConquistaTitle,
	list: readonly Conquista[] = CONQUISTAS,
): { readonly previous?: ConquistaTitle; readonly next?: ConquistaTitle } {
	const withPage = titlesOf(list).filter((t) => t.slug);
	const index = withPage.findIndex((t) => t.slug === title.slug);
	return { previous: withPage[index + 1], next: withPage[index - 1] };
}
