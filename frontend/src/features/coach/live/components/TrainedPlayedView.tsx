import { useEffect, useMemo, useState } from "react";
import { fetchPlayerRatings, fetchTrained, type TrainedMinutes } from "@/api/coachAnalysis";
import type { SeasonGameLog } from "@/api/coachGameExtras";
import { SelectField } from "@/components/form/SelectField";
import { LoadingState } from "@/components/ui";
import { Alert } from "@/components/ui/Alert";
import { t } from "@/i18n";
import { usePlan } from "../../plan/usePlan";
import { percent } from "../seasonStats";
import { concededByMoment, concededTrend, observerGames } from "../trainedPlayed";
import { GoalsTrend } from "./GoalsTrend";

const ROUNDS = 3;

interface TrainedPlayedViewProps {
	readonly teamId: string;
	readonly logs: readonly SeasonGameLog[];
	/** Whether the team rates players, for the data panel. */
	readonly rates: boolean;
}

/** Where goals are conceded, and what the analysis rests on. It prompts questions, it proves nothing. */
export function TrainedPlayedView({ teamId, logs, rates }: TrainedPlayedViewProps) {
	const { plan } = usePlan(teamId);
	const [blockId, setBlockId] = useState("");
	const [trained, setTrained] = useState<TrainedMinutes | null>(null);
	const [rounds, setRounds] = useState(0);
	const [error, setError] = useState<string | null>(null);
	const block = plan?.blocks.find((b) => b.id === blockId) ?? null;

	useEffect(() => {
		let cancelled = false;
		fetchTrained(teamId, block?.startsOn, block?.endsOn)
			.then((minutes) => !cancelled && setTrained(minutes))
			.catch((err) => {
				if (!cancelled) setError(err instanceof Error ? err.message : t("coach.analysis.error"));
			});
		return () => {
			cancelled = true;
		};
	}, [teamId, block?.startsOn, block?.endsOn]);

	useEffect(() => {
		if (!rates) return;
		fetchPlayerRatings(teamId)
			.then((ratings) => setRounds(new Set(ratings.map((r) => r.round)).size))
			.catch(() => undefined);
	}, [teamId, rates]);

	const inPeriod = useMemo(
		() =>
			block
				? logs.filter((log) => {
						const day = log.startsAt.slice(0, 10);
						return day >= block.startsOn && day <= block.endsOn;
					})
				: logs,
		[logs, block],
	);

	if (error) return <Alert>{error}</Alert>;
	if (!trained) return <LoadingState />;

	const rows = concededByMoment(inPeriod);
	const mostGoals = Math.max(1, ...rows.map((r) => r.conceded));
	const momentName = (moment: string) =>
		t(`coach.analysis.moment.${moment as "ORGANIZACAO_DEFENSIVA"}`);
	const trend = concededTrend(logs);
	const inBand = block
		? trend.flatMap((p, i) => (p.date >= block.startsOn && p.date <= block.endsOn ? [i] : []))
		: [];
	const band = inBand.length > 0 ? ([inBand[0], inBand.at(-1)] as [number, number]) : null;
	const questions = plan?.questions?.split("\n").filter((q) => q.trim()) ?? [];

	return (
		<div className="space-y-4">
			<section className="space-y-3 border border-border bg-surface p-3.5">
				<div className="flex flex-wrap items-end justify-between gap-3">
					<div>
						<h3 className="text-base font-semibold text-on-surface">{t("coach.analysis.title")}</h3>
						<p className="text-sm text-text-light">
							{t("coach.analysis.basis", {
								games: String(inPeriod.length),
								sessions: String(trained.sessions),
							})}
						</p>
					</div>
					<SelectField
						label={t("coach.analysis.period")}
						value={blockId}
						nullable
						nullLabel={t("coach.analysis.wholeSeason")}
						options={(plan?.blocks ?? []).map((b) => ({ value: b.id, label: b.name }))}
						onChange={setBlockId}
					/>
				</div>
				<dl className="grid grid-cols-[110px_minmax(0,1fr)] items-center gap-x-2 gap-y-1.5 text-sm">
					{rows.flatMap((row) => [
						<dt
							key={`${row.moment}-m`}
							className="text-[13px] font-medium leading-tight text-on-surface"
						>
							{momentName(row.moment)}
						</dt>,
						<dd key={`${row.moment}-g`} className="flex items-center gap-1.5">
							<i
								className="block h-3 bg-primary"
								style={{ width: `${(row.conceded / mostGoals) * 90}%` }}
							/>
							<span className="tabular-nums text-on-surface">{row.conceded}</span>
						</dd>,
					])}
				</dl>
			</section>
			<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
				{trend.length > 1 && (
					<section className="space-y-2 border border-border bg-surface p-3.5">
						<h3 className="text-base font-semibold text-on-surface">
							{block
								? t("coach.analysis.trendBlock", { block: block.name })
								: t("coach.analysis.trend")}
						</h3>
						<GoalsTrend points={trend} band={band} label={t("coach.analysis.trendLabel")} />
						<p className="text-sm text-text-light">{t("coach.analysis.trendNote")}</p>
					</section>
				)}
				<section className="space-y-2 border border-border bg-surface p-3.5">
					<h3 className="text-base font-semibold text-on-surface">{t("coach.analysis.data")}</h3>
					<ul className="divide-y divide-border text-sm">
						<li className="flex justify-between gap-3 py-1.5">
							<span>{t("coach.analysis.observerGames")}</span>
							<strong className="tabular-nums">
								{t("coach.report.outOf", {
									done: String(observerGames(logs)),
									of: String(logs.length),
								})}
							</strong>
						</li>
						<li className="flex justify-between gap-3 py-1.5">
							<span>{t("coach.analysis.classified")}</span>
							<strong className="tabular-nums">
								{percent(trained.classified, trained.exercises) ?? "–"}%
							</strong>
						</li>
						{rates && (
							<li className="flex justify-between gap-3 py-1.5">
								<span>{t("coach.analysis.rounds")}</span>
								<strong className="tabular-nums">
									{t("coach.report.outOf", { done: String(rounds), of: String(ROUNDS) })}
								</strong>
							</li>
						)}
					</ul>
					{questions.length > 0 && (
						<>
							<p className="pt-1 text-sm font-medium text-on-surface">
								{t("coach.analysis.questions")}
							</p>
							<ul className="list-disc space-y-0.5 pl-4 text-sm text-on-surface">
								{questions.map((question) => (
									<li key={question}>{question}</li>
								))}
							</ul>
						</>
					)}
				</section>
			</div>
		</div>
	);
}
