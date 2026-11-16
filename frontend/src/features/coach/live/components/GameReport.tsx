import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { ZoneGrid } from "@/components/ui/ZoneGrid";
import { t } from "@/i18n";
import { useReferencial } from "../../referencial/useReferencial";
import { firstHalfSeconds, formatClock, type LiveEvent, sortEvents } from "../liveGame";
import { type LivePlayer, playerLabel } from "../livePlayers";
import {
	efficacy,
	failedPrinciples,
	goalsByOrigin,
	matchSplits,
	type SplitRow,
	zoneCounts,
} from "../matchReport";
import { RotationMap } from "./RotationMap";

interface GameReportProps {
	readonly events: readonly LiveEvent[];
	readonly halfMinutes: number;
	readonly players: readonly LivePlayer[];
	/** The tactic the game started with. */
	readonly startingTactic: string | null;
	/** False for the youngest: only who played, and for how long. */
	readonly competitive: boolean;
}

function Panel({
	title,
	children,
}: {
	readonly title: string;
	readonly children: React.ReactNode;
}) {
	return (
		<section aria-label={title} className="space-y-2 border border-border bg-surface p-3.5">
			<h3 className="text-base font-semibold text-on-surface">{title}</h3>
			{children}
		</section>
	);
}

function SplitTable({
	rows,
	label,
	name,
}: {
	readonly rows: readonly SplitRow[];
	readonly label: string;
	readonly name: (key: string) => string;
}) {
	return (
		<div className="overflow-x-auto">
			<table className="w-full text-sm">
				<thead className="text-xs text-text-light">
					<tr>
						<th className="py-1 text-left font-medium">{label}</th>
						<th className="px-2 py-1 text-right font-medium">{t("coach.report.time")}</th>
						<th className="px-2 py-1 text-right font-medium">{t("coach.report.goalFor")}</th>
						<th className="py-1 text-right font-medium">{t("coach.report.goalAgainst")}</th>
					</tr>
				</thead>
				<tbody className="divide-y divide-border">
					{rows.map((row) => (
						<tr key={row.key}>
							<th scope="row" className="py-1 text-left font-medium text-on-surface">
								{name(row.key)}
							</th>
							<td className="px-2 py-1 text-right tabular-nums">{formatClock(row.seconds)}</td>
							<td className="px-2 py-1 text-right tabular-nums">{row.goalsFor}</td>
							<td className="py-1 text-right tabular-nums">{row.goalsAgainst}</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}

/** What the game's log says, showing only what was collected. */
export function GameReport({
	events,
	halfMinutes,
	players,
	startingTactic,
	competitive,
}: GameReportProps) {
	const referencial = useReferencial();
	const [map, setMap] = useState<"RECOVERY" | "LOSS">("RECOVERY");
	const splits = matchSplits(events, halfMinutes, startingTactic);
	const halfTime = firstHalfSeconds(sortEvents(events), halfMinutes);
	const hasRotation = Object.keys(splits.rotation.stints).length > 0;

	const rotation = hasRotation && (
		<Panel title={t("coach.report.rotation")}>
			<RotationMap rotation={splits.rotation} players={players} halfTime={halfTime} />
		</Panel>
	);
	if (!competitive) return rotation || null;

	const origins = goalsByOrigin(events);
	const failed = failedPrinciples(events);
	const rates = efficacy(events);
	const counts = zoneCounts(events, map);
	const anyMap = zoneCounts(events, "RECOVERY") ?? zoneCounts(events, "LOSS");
	const names = new Map(players.map((p) => [p.id, playerLabel(p)]));
	const principle = (code: string) =>
		referencial?.principles.find((p) => p.code === code)?.name ?? code;
	const { US: fiveUs, THEM: fiveThem } = splits.fiveFour;

	return (
		<div className="space-y-4">
			<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
				{origins.length > 0 && (
					<Panel title={t("coach.report.origins")}>
						<table className="w-full text-sm">
							<thead className="text-xs text-text-light">
								<tr>
									<th className="py-1 text-left font-medium">{t("coach.report.origin")}</th>
									<th className="px-2 py-1 text-right font-medium">{t("coach.report.goalFor")}</th>
									<th className="py-1 text-right font-medium">{t("coach.report.goalAgainst")}</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-border">
								{origins.map((row) => (
									<tr key={row.origin}>
										<th scope="row" className="py-1 text-left font-medium text-on-surface">
											{t(`coach.report.originGroup.${row.origin}`)}
										</th>
										<td className="px-2 py-1 text-right tabular-nums">{row.us}</td>
										<td className="py-1 text-right tabular-nums">{row.them}</td>
									</tr>
								))}
							</tbody>
						</table>
						{failed.length > 0 && (
							<div className="space-y-1 pt-1">
								<p className="text-sm font-medium text-on-surface">
									{t("coach.report.failedPrinciples")}
								</p>
								<div className="flex flex-wrap gap-1.5">
									{failed.map(({ code, count }) => (
										<Badge key={code} variant="primary">
											{principle(code)}, {count}
										</Badge>
									))}
								</div>
							</div>
						)}
					</Panel>
				)}
				{rates.length > 0 && (
					<Panel title={t("coach.report.efficacy")}>
						<ul className="divide-y divide-border text-sm">
							{rates.map((row) => (
								<li key={row.key} className="flex justify-between gap-3 py-1.5">
									<span className="text-on-surface">{t(`coach.report.rate.${row.key}`)}</span>
									<span className="tabular-nums text-on-surface">
										<strong>
											{t("coach.report.outOf", { done: String(row.done), of: String(row.of) })}
										</strong>
										{row.percent != null && `, ${row.percent}%`}
									</span>
								</li>
							))}
						</ul>
					</Panel>
				)}
			</div>
			{rotation}
			{splits.tactics.length > 0 && (
				<Panel title={t("coach.report.tactics")}>
					<SplitTable rows={splits.tactics} label={t("coach.live.tactic")} name={(key) => key} />
				</Panel>
			)}
			{hasRotation && splits.lineups.length > 0 && (
				<Panel title={t("coach.report.lineups")}>
					<SplitTable
						rows={splits.lineups}
						label={t("coach.report.five")}
						name={(key) =>
							key
								.split(",")
								.map((id) => names.get(id)?.split(" · ")[0] ?? "?")
								.join(" ")
						}
					/>
				</Panel>
			)}
			{splits.scoreStates.length > 0 && (
				<Panel title={t("coach.report.scoreStates")}>
					<SplitTable
						rows={splits.scoreStates}
						label={t("coach.report.scoreState")}
						name={(key) => t(`coach.report.state.${key as "AHEAD"}`)}
					/>
				</Panel>
			)}
			{(fiveUs.seconds > 0 || fiveThem.seconds > 0) && (
				<Panel title={t("coach.report.fiveFour")}>
					<SplitTable
						rows={[
							{ key: "US", ...fiveUs },
							{ key: "THEM", ...fiveThem },
						].filter((row) => row.seconds > 0)}
						label={t("coach.report.who")}
						name={(key) => t(`coach.report.side.${key as "US"}`)}
					/>
				</Panel>
			)}
			{anyMap && (
				<Panel title={t("coach.report.map")}>
					<div className="flex gap-1">
						{(["RECOVERY", "LOSS"] as const).map((kind) => (
							<button
								key={kind}
								type="button"
								aria-pressed={map === kind}
								onClick={() => setMap(kind)}
								className={`min-h-11 cursor-pointer rounded border px-3 text-sm font-semibold ${
									map === kind
										? "border-navy-fill bg-navy-fill text-on-navy-fill"
										: "border-border bg-surface text-on-surface"
								}`}
							>
								{t(`coach.live.event.${kind}`)}
							</button>
						))}
					</div>
					<ZoneGrid
						label={t("coach.report.map")}
						counts={counts ?? Array.from({ length: 12 }, () => 0)}
					/>
				</Panel>
			)}
		</div>
	);
}
