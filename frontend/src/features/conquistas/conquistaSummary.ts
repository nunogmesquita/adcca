import type { ModalidadeKey } from "@/features/modalidades/modalidades";
import { t } from "@/i18n";
import {
	CONQUISTAS,
	CONQUISTAS_PATH,
	type Conquista,
	type ConquistaSport,
	resultsOf,
	sportsWithResults,
} from "./conquistas";

export interface ConquistaSummary {
	/** "3 títulos", or what the sport has when it has no titles yet. */
	readonly text: string;
	readonly to: string;
}

/** What a sport's card says about its results; undefined for a sport with none on record. */
export function conquistaSummary(
	sport: ModalidadeKey,
	list: readonly Conquista[] = CONQUISTAS,
): ConquistaSummary | undefined {
	if (!sportsWithResults(list).includes(sport as ConquistaSport)) return undefined;

	const titles = resultsOf(sport as ConquistaSport, "title", list).length;
	const text =
		titles === 0
			? t("pages.conquistas.summaryNone")
			: titles === 1
				? t("pages.conquistas.summaryOne")
				: t("pages.conquistas.summaryMany", { count: titles });
	return { text, to: `${CONQUISTAS_PATH}#${sport}` };
}
