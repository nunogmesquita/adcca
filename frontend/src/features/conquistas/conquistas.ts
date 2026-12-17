import type { ModalidadeKey } from "@/features/modalidades/modalidades";

export const CONQUISTAS_PATH = "/modalidades/palmares";

/** The page's former address, kept as a redirect for links already out there. */
export const LEGACY_CONQUISTAS_PATH = "/modalidades/conquistas";

export type ConquistaSport = Extract<ModalidadeKey, "futsal" | "volleyball" | "chess">;

export interface ConquistaPhoto {
	readonly src: string;
	readonly alt: string;
}

interface ConquistaBase {
	readonly sport: ConquistaSport;
	/** Full name, as read in a list: "Campeão Distrital de Júniores". */
	readonly name: string;
	/** Team photos; the first is the thumbnail on the row. */
	readonly gallery?: readonly ConquistaPhoto[];
	/** Full names of the players, shown when the row is opened. */
	readonly squad?: readonly string[];
	readonly staff?: readonly string[];
}

export interface ConquistaTitle extends ConquistaBase {
	readonly tier: "title";
	readonly season: string;
	/** Short honour: "Campeão distrital". */
	readonly honour: string;
	readonly ageGroup: string;
}

export interface ConquistaResult extends ConquistaBase {
	/** "podium": a 2nd or 3rd place, a semi-final, or first in a group. */
	readonly tier: "final" | "podium" | "participation";
	/** Leave out when the club has not confirmed it. */
	readonly season?: string;
}

export type Conquista = ConquistaTitle | ConquistaResult;

/** The club's results. Only tier "title" counts as a title on the sport's card. */
export const CONQUISTAS: readonly Conquista[] = [
	{
		sport: "futsal",
		tier: "title",
		name: "Campeão Interdistrital de Júniores",
		season: "2024/2025",
		honour: "Campeão interdistrital",
		ageGroup: "Júniores",
		gallery: [
			{
				src: "/images/palmares/juniores-2024-2025.jpg",
				alt: "A equipa de Júniores com as camisolas de campeões, 2024/2025",
			},
		],
		squad: [
			"Afonso Rodrigues",
			"Eduardo Gomes",
			"Francisco Fernandes",
			"Gonçalo Gomes",
			"Gonçalo Vieira",
			"João Ferreira",
			"Lucas Alves",
			"Marco Cruz",
			"Martim Ferreira",
			"Martin Vincent",
			"Miguel Campos",
			"Miguel Gonçalves",
			"Pablo Fernandes",
			"Rafael Gonçalves",
			"Ruben Costa",
			"Tiago Aguileira",
			"Tomás Martins",
		],
	},
	{
		sport: "futsal",
		tier: "title",
		name: "Campeão Distrital de Iniciados",
		season: "2017/2018",
		honour: "Campeão distrital",
		ageGroup: "Iniciados",
		gallery: [
			{
				src: "/images/palmares/iniciados-2017-2018.jpg",
				alt: "A equipa de Iniciados campeã distrital em 2017/2018",
			},
		],
		squad: [
			"Diogo Guimarães",
			"Eduardo Costa",
			"Filipe Gonçalves",
			"Francisco Carneiro",
			"Francisco Ilhao",
			"Gonçalo Ferreira",
			"Hugo Machado",
			"Joel Santos",
			"José Couto",
			"José Gomes",
			"José Magalhães",
			"João Martins",
			"João Rodrigues",
			"Miguel Carvalho",
			"Miguel Vitor",
			"Pedro Rodrigues",
		],
	},
	{
		sport: "futsal",
		tier: "title",
		name: "Campeão Distrital de Iniciados",
		season: "2014/2015",
		honour: "Campeão distrital",
		ageGroup: "Iniciados",
		gallery: [
			{
				src: "/images/palmares/iniciados-2014-2015.jpg",
				alt: "A equipa de Iniciados campeã distrital em 2014/2015, com a equipa técnica",
			},
		],
		squad: [
			"Alexandre Moreira",
			"António Ribeiro",
			"Bernardo Sá",
			"Daniel Veloso",
			"David Coelho",
			"Fabio Batista",
			"Francisco Santo",
			"Francisco Sá",
			"Gonçalo Sa",
			"Gustavo Sa",
			"Ivo Azevedo",
			"José Nunes",
			"Pedro Lima",
			"Rafael Dias",
			"Sergio Maia",
			"Tiago Couto",
		],
	},
	{
		sport: "futsal",
		tier: "title",
		name: "Campeão Concelhio de Traquinas",
		season: "2025/2026",
		honour: "Campeão concelhio",
		ageGroup: "Traquinas",
	},
	{
		sport: "futsal",
		tier: "title",
		name: "Campeão Concelhio de Traquinas",
		season: "2024/2025",
		honour: "Campeão concelhio",
		ageGroup: "Traquinas",
	},
	{
		sport: "futsal",
		tier: "title",
		name: "Vencedor da Taça ACFAST de Traquinas",
		season: "2024/2025",
		honour: "Vencedor da Taça ACFAST",
		ageGroup: "Traquinas",
	},
	{
		sport: "futsal",
		tier: "title",
		name: "Campeão Concelhio de Traquinas",
		season: "2023/2024",
		honour: "Campeão concelhio",
		ageGroup: "Traquinas",
	},
	{
		sport: "futsal",
		tier: "title",
		name: "Campeão Concelhio de Traquinas",
		season: "2022/2023",
		honour: "Campeão concelhio",
		ageGroup: "Traquinas",
	},
	{
		sport: "futsal",
		tier: "title",
		name: "Vencedor da Taça ACFAST de Traquinas",
		season: "2022/2023",
		honour: "Vencedor da Taça ACFAST",
		ageGroup: "Traquinas",
	},
	{
		sport: "futsal",
		tier: "final",
		name: "Final da Taça AF Braga de Júniores",
		season: "2014/2015",
		squad: [
			"Alex",
			"Bruno Carneiro",
			"José Sousa",
			"João Fernandes",
			"Marcos Barroso",
			"Nuno Pinheiro",
			"Pedro Guimarães",
			"Rui Machado",
			"Rui Silva",
		],
	},
	{
		sport: "futsal",
		tier: "final",
		name: "Final do Campeonato Concelhio ao ar livre de Traquinas",
		season: "2023/2024",
	},
	{
		sport: "futsal",
		tier: "podium",
		name: "Vice-campeão Distrital de Benjamins",
		season: "2025/2026",
		squad: [
			"Afonso Melo",
			"Francisco Camposinhos",
			"Gabriel Paiva",
			"Guilherme Oliveira",
			"Maria Quintela",
			"Martim Lopes",
			"Martim Machado",
			"Matias Ferreira",
			"Miguel Junqueira",
			"Pedro Sampaio",
			"Tomás Silva",
		],
	},
	{
		sport: "futsal",
		tier: "podium",
		name: "Vice-campeão Concelhio de Iniciados",
		season: "2025/2026",
	},
	{
		sport: "futsal",
		tier: "podium",
		name: "3.º lugar no Apuramento de Campeão Distrital de Iniciados",
		season: "2025/2026",
		squad: [
			"Dinis Silva",
			"Diogo Silva",
			"Duarte Silva",
			"Francisco Miranda",
			"Francisco Quintela",
			"Gonçalo Melo",
			"João Mesquita",
			"Manuel Neves",
			"Miguel Matos",
			"Pedro Gomes",
			"Rui Pinheiro",
			"Vasco Lopes",
			"Vasco Moreira",
		],
	},
	{
		sport: "futsal",
		tier: "podium",
		name: "Meia-final da Taça do Minho de Juvenis",
		season: "2024/2025",
		squad: [
			"Duarte Conceição",
			"Duarte Silva",
			"Eduardo Andrade",
			"Eduardo Gomes",
			"Gonçalo Costa",
			"Gonçalo Dias",
			"Guilherme Osório",
			"Marco Cruz",
			"Martim Rodrigues",
			"Martin Vincent",
			"Miguel Campos",
			"Pedro Sampaio",
			"Rafael Gonçalves",
			"Ruben Costa",
			"Rui Pinheiro",
			"Tiago Aguileira",
		],
	},
	{
		sport: "futsal",
		tier: "podium",
		name: "3.º lugar no Apuramento de Campeão Distrital de Júniores",
		season: "2023/2024",
		squad: [
			"Afonso Rodrigues",
			"Alexandre Ferreira",
			"Francisco Fernandes",
			"Gonçalo Gomes",
			"Gonçalo Vieira",
			"João Ferreira",
			"João Lima",
			"Martim Ferreira",
			"Martin Vincent",
			"Miguel Campos",
			"Miguel Gonçalves",
			"Pablo Fernandes",
			"Pedro Fernandes",
			"Rui Viana",
			"Tomás Martins",
			"Vítor Pinto",
		],
	},
	{
		sport: "futsal",
		tier: "podium",
		name: "Meia-final do Campeonato Distrital e da Taça AF Braga de Júniores",
		season: "2022/2023",
		squad: [
			"Alexandre Ferreira",
			"Francisco Fernandes",
			"Fábio Torres",
			"Gonçalo Gomes",
			"Gustavo Santos",
			"João Ferreira",
			"João Lima",
			"Martim Ferreira",
			"Nuno Silva",
			"Pablo Fernandes",
			"Rui Viana",
			"Tomás Martins",
			"Tomás Silva",
			"Vítor Pinto",
		],
	},
	{
		sport: "futsal",
		tier: "podium",
		name: "Vice-campeão Distrital de Iniciados",
		season: "2021/2022",
		gallery: [
			{
				src: "/images/palmares/iniciados-2021-2022.jpg",
				alt: "A equipa de Iniciados abraçada antes de um jogo, 2021/2022",
			},
		],
		squad: [
			"Afonso Guimarães",
			"Afonso Paiva",
			"Afonso Rodrigues",
			"Edgar Pereira",
			"Eduardo Gomes",
			"Gabriel Moreira",
			"Gonçalo Rodrigues",
			"Marco Cruz",
			"Martin Vincent",
			"Tiago Barbosa",
			"Tiago Cardoso",
			"Tiago Ferreira",
		],
	},
	{
		sport: "futsal",
		tier: "podium",
		name: "3.º lugar no Campeonato Distrital de Benjamins",
		season: "2018/2019",
		squad: [
			"Afonso Alves",
			"Afonso Ferreira",
			"Afonso Guimarães",
			"Afonso Navega",
			"Dinis Silva",
			"Eduardo Gomes",
			"Gonçalo Rodrigues",
			"Pedro Sampaio",
			"Pedro Silva",
			"Rafael Gonçalves",
			"Rafael Pereira",
			"Tiago Aguileira",
		],
	},
	{
		sport: "futsal",
		tier: "podium",
		name: "Meia-final da Taça AF Braga de Juvenis",
		season: "2016/2017",
		squad: [
			"António Ribeiro",
			"Fabio Batista",
			"Francisco Couto",
			"Francisco Sá",
			"Gonçalo Sa",
			"José Nunes",
			"Luís Novais",
			"Pedro Andrade",
			"Rafael Dias",
			"Rafael Ferreira",
			"Tiago Couto",
		],
	},
	{
		sport: "futsal",
		tier: "final",
		name: "Fase final do Campeonato Nacional de Iniciados",
		season: "2017/2018",
	},
	{
		sport: "volleyball",
		tier: "podium",
		name: "1.º lugar na Série D do Campeonato de Infantis Femininos da AV Porto",
		season: "2025/2026",
	},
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
