import type { PlayerEvaluation } from "@/api/certification";
import { t } from "@/i18n";

export type Trait = keyof Omit<PlayerEvaluation, "comment">;

/** What FPF asks about each player, in the order it is rated. */
export const TRAITS: readonly Trait[] = [
	"commitment",
	"respect",
	"teamwork",
	"autonomy",
	"performance",
];

export const traitLabel = (trait: Trait) => t(`admin.certification.evaluation.trait.${trait}`);

export const NOT_EVALUATED: PlayerEvaluation = {
	commitment: null,
	respect: null,
	teamwork: null,
	autonomy: null,
	performance: null,
	comment: null,
};
