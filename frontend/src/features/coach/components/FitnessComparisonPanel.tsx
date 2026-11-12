import { useEffect, useMemo, useState } from "react";
import {
	type AssessmentSummary,
	type FitnessComparison,
	type FitnessVerdict,
	fetchFitnessComparison,
	type PhysicalAthlete,
} from "@/api/coachPhysical";
import { SelectField } from "@/components/form/SelectField";
import { Alert, Badge, ChipGroup, EmptyState } from "@/components/ui";
import { t } from "@/i18n";
import { birthQuarterLabel } from "@/utils/birthQuarter";
import { formatDate } from "@/utils/dateUtils";
import { shortName } from "@/utils/shortName";
import { comparableSessions, maturityLabel, verdictLabel, windowLabel } from "../physical/fitness";
import { formatNumber } from "../physical/physical";

interface FitnessComparisonPanelProps {
	readonly teamId: string;
	readonly assessments: readonly AssessmentSummary[];
	readonly athletes: readonly PhysicalAthlete[];
	/** Birth quarter and maturation are the futsal escalões' columns. */
	readonly showGrowth: boolean;
}

const MAX_DECIMALS = 2;

const VERDICT_BADGE = { IMPROVED: "green", DECLINED: "amber", NOISE: "gray" } as const;

const sessionLabel = (a: AssessmentSummary) =>
	[a.window ? windowLabel(a.window) : a.title, formatDate(a.assessedOn)].filter(Boolean).join(", ");

/** A column of times keeps its decimals: 2,00 beside 1,98, not 2. */
function decimalsIn(values: readonly (number | null)[]): number {
	const longest = Math.max(
		...values.map((v) => (v == null ? 0 : (String(v).split(".")[1]?.length ?? 0))),
	);
	return Math.min(longest, MAX_DECIMALS);
}

function result(value: number | null, decimals: number): string {
	if (value == null) return "—";
	return value.toLocaleString("pt-PT", {
		minimumFractionDigits: decimals,
		maximumFractionDigits: decimals,
	});
}

function changeText(change: number | null): string {
	if (change == null) return "";
	return `${change > 0 ? "+" : ""}${formatNumber(change)}`;
}

/**
 * Two sessions side by side, one test at a time, each player against themselves. On a phone the
 * birth quarter, maturation and the old result give way to the change itself.
 */
export function FitnessComparisonPanel({
	teamId,
	assessments,
	athletes,
	showGrowth,
}: FitnessComparisonPanelProps) {
	const sessions = useMemo(() => comparableSessions(assessments), [assessments]);
	const [from, setFrom] = useState<string | null>(null);
	const [to, setTo] = useState<string | null>(null);
	const [comparison, setComparison] = useState<FitnessComparison | null>(null);
	const [metricId, setMetricId] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);

	const fromId = from ?? sessions.at(-2)?.id ?? null;
	const toId = to ?? sessions.at(-1)?.id ?? null;

	useEffect(() => {
		if (!fromId || !toId || fromId === toId) return;
		let current = true;
		fetchFitnessComparison(teamId, fromId, toId)
			.then((loaded) => {
				if (!current) return;
				setComparison(loaded);
				setError(null);
			})
			.catch((err) => {
				if (current) {
					setError(err instanceof Error ? err.message : t("coach.physical.fitness.errorLoad"));
				}
			});
		return () => {
			current = false;
		};
	}, [teamId, fromId, toId]);

	const options = sessions.map((s) => ({ value: s.id, label: sessionLabel(s) }));
	const metric =
		comparison?.metrics.find((m) => m.metricId === metricId) ?? comparison?.metrics[0] ?? null;
	const byId = new Map(athletes.map((a) => [a.athleteId, a]));
	const decimals = decimalsIn(metric?.players.flatMap((p) => [p.before, p.after]) ?? []);

	return (
		<section aria-label={t("coach.physical.fitness.title")} className="space-y-3">
			<h3 className="text-base font-semibold text-on-surface">
				{t("coach.physical.fitness.title")}
			</h3>
			{sessions.length < 2 ? (
				<EmptyState message={t("coach.physical.fitness.empty")} />
			) : (
				<>
					<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
						<SelectField
							label={t("coach.physical.fitness.from")}
							value={fromId ?? ""}
							options={options}
							onChange={setFrom}
						/>
						<SelectField
							label={t("coach.physical.fitness.to")}
							value={toId ?? ""}
							options={options}
							onChange={setTo}
						/>
					</div>
					{error && <Alert>{error}</Alert>}
					{comparison?.protocolChanged && (
						<Alert tone="warning">{t("coach.physical.fitness.protocolChanged")}</Alert>
					)}
					{comparison && metric && (
						<>
							<ChipGroup
								legend={t("coach.physical.fitness.test")}
								hideLegend
								name="fitness-test"
								options={comparison.metrics.map((m) => ({ value: m.metricId, label: m.name }))}
								value={metric.metricId}
								onChange={setMetricId}
							/>
							<div className="overflow-x-auto rounded-xl border border-border bg-surface">
								<table className="w-full min-w-max text-sm">
									<thead className="bg-surface-container text-left text-xs text-text-light">
										<tr>
											<th
												scope="col"
												className="sticky left-0 z-10 bg-surface-container px-3 py-2 font-medium"
											>
												{t("coach.physical.fitness.player")}
											</th>
											{showGrowth && (
												<>
													<th scope="col" className="hidden px-3 py-2 font-medium md:table-cell">
														{t("coach.physical.fitness.born")}
													</th>
													<th scope="col" className="hidden px-3 py-2 font-medium md:table-cell">
														{t("coach.physical.fitness.maturation")}
													</th>
												</>
											)}
											<th
												scope="col"
												className="hidden px-3 py-2 text-right font-medium sm:table-cell"
											>
												{t("coach.physical.fitness.from")}
												{metric.unit && ` (${metric.unit})`}
											</th>
											<th scope="col" className="px-3 py-2 text-right font-medium">
												{t("coach.physical.fitness.to")}
												{metric.unit && ` (${metric.unit})`}
											</th>
											<th scope="col" className="px-3 py-2 font-medium">
												{t("coach.physical.fitness.evolution")}
											</th>
											<th scope="col" className="px-3 py-2 text-right font-medium">
												{t("coach.physical.fitness.club")}
											</th>
										</tr>
									</thead>
									<tbody className="divide-y divide-border">
										{metric.players.map((player) => {
											const athlete = byId.get(player.athleteId);
											return (
												<tr key={player.athleteId}>
													<th
														scope="row"
														className="sticky left-0 z-10 whitespace-nowrap bg-surface px-3 py-2 text-left font-medium text-on-surface"
													>
														{shortName(player.name)}
													</th>
													{showGrowth && (
														<>
															<td className="hidden px-3 py-2 text-text-light md:table-cell">
																{athlete ? birthQuarterLabel(athlete.birthDate) : ""}
															</td>
															<td className="hidden whitespace-nowrap px-3 py-2 text-text-light md:table-cell">
																{athlete?.maturity && maturityLabel(athlete.maturity)}
																{athlete?.maturity?.growthPhase && (
																	<span className="block text-xs text-on-surface">
																		{t("coach.physical.maturity.growthPhase")}
																	</span>
																)}
															</td>
														</>
													)}
													<td className="hidden px-3 py-2 text-right tabular-nums sm:table-cell">
														{result(player.before, decimals)}
													</td>
													<td className="px-3 py-2 text-right tabular-nums">
														{result(player.after, decimals)}
													</td>
													<td className="whitespace-nowrap px-3 py-2">
														<VerdictBadge
															verdict={player.verdict}
															change={changeText(player.change)}
														/>
													</td>
													<td className="px-3 py-2 text-right tabular-nums text-text-light">
														{player.percentile == null
															? t("coach.physical.fitness.clubEmpty")
															: t("coach.physical.fitness.percentile", {
																	value: String(player.percentile),
																})}
													</td>
												</tr>
											);
										})}
									</tbody>
								</table>
							</div>
							<p className="max-w-2xl text-xs text-text-light">
								{metric.typicalError == null
									? t("coach.physical.fitness.noteSwc")
									: t("coach.physical.fitness.noteTe")}{" "}
								{t("coach.physical.fitness.noteClub")}
							</p>
						</>
					)}
					{comparison && !metric && (
						<EmptyState variant="section" message={t("coach.physical.fitness.noResults")} />
					)}
				</>
			)}
		</section>
	);
}

function VerdictBadge({
	verdict,
	change,
}: Readonly<{ verdict: FitnessVerdict | null; change: string }>) {
	return (
		<span className="inline-flex items-center gap-2">
			<Badge variant={verdict ? VERDICT_BADGE[verdict] : "gray"}>{verdictLabel(verdict)}</Badge>
			<span className="tabular-nums text-xs text-text-light">{change}</span>
		</span>
	);
}
