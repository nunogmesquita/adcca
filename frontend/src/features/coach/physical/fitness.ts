import type { AssessmentProtocol, FitnessVerdict, Metric, TestWindow } from "@/api/coachPhysical";
import type { TeamFeatures } from "@/api/teams";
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

const MAX_DECIMALS = 2;

/** A column of times keeps its decimals: 2,00 beside 1,98, not 2. */
export function decimalsIn(values: readonly number[]): number {
	const longest = Math.max(0, ...values.map((v) => String(v).split(".")[1]?.length ?? 0));
	return Math.min(longest, MAX_DECIMALS);
}

export function resultText(value: number | null, decimals: number): string {
	if (value == null) return "—";
	return value.toLocaleString("pt-PT", {
		minimumFractionDigits: decimals,
		maximumFractionDigits: decimals,
	});
}

/** A change with its sign, "-0,07"; "" with nothing to compare. */
export function changeText(change: number | null): string {
	if (change == null) return "";
	return `${change > 0 ? "+" : ""}${formatNumber(change)}`;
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

/** The hour for a time field; older sessions could have written it in words, which it can't show. */
export function clockOnly(time: string | null | undefined): string {
	return time && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : "";
}

/** Null when nothing was filled in, so an empty form does not read as a protocol. */
export function cleanProtocol(protocol: AssessmentProtocol): AssessmentProtocol | null {
	const entries = Object.entries(protocol).filter(([, value]) => value != null && value !== "");
	return entries.length === 0 ? null : Object.fromEntries(entries);
}
