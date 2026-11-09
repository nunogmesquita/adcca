import type {
	AssessmentProtocol,
	AssessmentSummary,
	FitnessVerdict,
	Maturity,
	Metric,
	TestWindow,
} from "@/api/coachPhysical";
import { t } from "@/i18n";
import { formatNumber } from "./physical";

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

/** The line a player's maturation reads as. */
export function maturityLabel(maturity: Maturity): string {
	switch (maturity.status) {
		case "ESTIMATED":
			return t("coach.physical.maturity.percent", {
				percent: formatNumber(maturity.percentOfAdultHeight ?? 0, 0),
			});
		case "NO_PARENT_HEIGHTS":
			return t("coach.physical.maturity.noParents");
		case "NO_MEASUREMENTS":
			return t("coach.physical.maturity.noMeasurements");
		default:
			return t("coach.physical.maturity.outOfAge");
	}
}

/** A retest only measures noise: what a coach compares are the sessions of the season, oldest first. */
export function comparableSessions(assessments: readonly AssessmentSummary[]): AssessmentSummary[] {
	return assessments
		.filter((a) => a.retestOf == null)
		.sort((a, b) => a.assessedOn.localeCompare(b.assessedOn));
}

/** The escalão's battery first; everything else, the coach's own tests too, stays one tap away. */
/**
 * The tests a team is offered: a team without goalkeepers (volleyball) is not offered the
 * goalkeeper tests, unless one is already chosen.
 */
export function offeredMetrics(
	metrics: readonly Metric[],
	goalkeeper: boolean,
	selectedIds: readonly string[] = [],
): Metric[] {
	return metrics.filter(
		(m) => goalkeeper || !m.code.startsWith("GR_") || selectedIds.includes(m.id),
	);
}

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
