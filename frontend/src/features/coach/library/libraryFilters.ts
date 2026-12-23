import type { ExerciseFilters } from "@/api/coachLibrary";

/**
 * The library's filters as the page's address, so going into an exercise and back keeps them.
 * Each sport has its own library, so the sport is there too.
 */
export function toSearch(filters: ExerciseFilters): Record<string, string> {
	return {
		...(filters.sport && { modalidade: filters.sport }),
		...(filters.q && { q: filters.q }),
		...(filters.players != null && { jogadores: String(filters.players) }),
		...(filters.authorId && { autor: filters.authorId }),
		...(filters.principle && { principio: filters.principle }),
		...(filters.goalkeeper != null && { para: filters.goalkeeper ? "gr" : "campo" }),
	};
}

export function fromSearch(params: URLSearchParams): ExerciseFilters {
	const players = params.get("jogadores");
	const forWho = params.get("para");
	return {
		...(params.get("q") && { q: params.get("q") as string }),
		...(players && /^\d+$/.test(players) && { players: Number(players) }),
		...(params.get("autor") && { authorId: params.get("autor") as string }),
		...(params.get("principio") && { principle: params.get("principio") as string }),
		...(forWho && { goalkeeper: forWho === "gr" }),
	};
}
