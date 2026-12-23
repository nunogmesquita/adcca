import type {
	AssessmentProtocol,
	AssessmentSummary,
	FitnessVerdict,
	Metric,
	TestWindow,
} from "@/api/coachPhysical";
import type { TeamFeatures } from "@/api/teams";
import { t } from "@/i18n";

export const TEST_WINDOWS: readonly TestWindow[] = ["PRE_SEASON", "MID_SEASON", "END_SEASON"];

export function windowLabel(window: TestWindow): string {
	switch (window) {
		case "PRE_SEASON":
			return t("coach.physical.window.PRE_SEASON");
		case "MID_SEASON":
			return t("coach.physical.window.MID_SEASON");
		default:
			return t("coach.physical.window.END_SEASON");
	}
}

export function verdictLabel(verdict: FitnessVerdict | null): string {
	switch (verdict) {
		case "IMPROVED":
			return t("coach.physical.fitness.IMPROVED");
		case "DECLINED":
			return t("coach.physical.fitness.DECLINED");
		case "NOISE":
			return t("coach.physical.fitness.NOISE");
		default:
			return t("coach.physical.fitness.unknown");
	}
}

/** A retest only measures noise: what a coach compares are the sessions of the season, oldest first. */
export function comparableSessions(assessments: readonly AssessmentSummary[]): AssessmentSummary[] {
	return assessments
		.filter((a) => a.retestOf == null)
		.sort((a, b) => a.assessedOn.localeCompare(b.assessedOn));
}

/** A test only a goalkeeper does. */
export const goalkeeperOnly = (metric: Pick<Metric, "code">) => metric.code.startsWith("GR_");

/**
 * The tests a team is offered: without the ones its sport retired and, when it has no goalkeepers
 * (volleyball), without theirs. One already chosen always shows.
 */
export function offeredMetrics(
	metrics: readonly Metric[],
	{ goalkeeper, retiredTests = [] }: Pick<TeamFeatures, "goalkeeper" | "retiredTests">,
	selectedIds: readonly string[] = [],
): Metric[] {
	return metrics.filter(
		(m) =>
			selectedIds.includes(m.id) ||
			((goalkeeper || !goalkeeperOnly(m)) && !retiredTests.includes(m.code)),
	);
}

/** The escalão's battery first; everything else, the coach's own tests too, stays one tap away. */
export function splitBattery(
	metrics: readonly Metric[],
	battery: readonly string[] | undefined,
): { battery: Metric[]; others: Metric[] } {
	if (!battery) return { battery: [...metrics], others: [] };
	return {
		battery: battery.flatMap((code) => metrics.filter((m) => m.code === code)),
		others: metrics.filter((m) => !battery.includes(m.code)),
	};
}

/** Null when nothing was filled in, so an empty form does not read as a protocol. */
export function cleanProtocol(protocol: AssessmentProtocol): AssessmentProtocol | null {
	const entries = Object.entries(protocol).filter(([, value]) => value != null && value !== "");
	return entries.length === 0 ? null : Object.fromEntries(entries);
}
