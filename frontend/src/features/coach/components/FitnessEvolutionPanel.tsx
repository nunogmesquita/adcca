import { useEffect, useState } from "react";
import {
	type FitnessMetricEvolution,
	type FitnessPlayerEvolution,
	type FitnessVerdict,
	fetchFitnessEvolution,
} from "@/api/coachPhysical";
import { Sparkline } from "@/components/charts/Sparkline";
import { type SortableColumn, SortableTable } from "@/components/table/SortableTable";
import { Alert, Badge, Button, ChipGroup, EmptyState, LoadingState } from "@/components/ui";
import { Avatar } from "@/components/ui/Avatar";
import { t } from "@/i18n";
import { initials } from "@/utils/initials";
import { shortName } from "@/utils/shortName";
import { changeText, decimalsIn, resultText, verdictLabel } from "../physical/fitness";
import { a4Assets } from "../print/a4Assets";
import { downloadPdf } from "../print/a4Output";
import { evolutionSheet } from "../print/evolutionSheet";
import { pdfSheet } from "../print/pdfSheet";
import { PlayerTrendChart } from "./PlayerTrendChart";

interface FitnessEvolutionPanelProps {
	readonly teamId: string;
	readonly teamName: string;
}

const VERDICT_BADGE = { IMPROVED: "green", DECLINED: "amber", NOISE: "gray" } as const;

const lastOf = (player: FitnessPlayerEvolution) => player.points.at(-1)?.value ?? null;

/**
 * The season's results, one test at a time: each player's line, last result and change since the
 * first, with the chosen player's chart against the team's average beside it.
 */
export function FitnessEvolutionPanel({ teamId, teamName }: FitnessEvolutionPanelProps) {
	const [metrics, setMetrics] = useState<FitnessMetricEvolution[] | null>(null);
	const [metricId, setMetricId] = useState<string | null>(null);
	const [playerId, setPlayerId] = useState<string | null>(null);
	const [downloading, setDownloading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let current = true;
		setMetrics(null);
		setError(null);
		fetchFitnessEvolution(teamId)
			.then((loaded) => current && setMetrics(loaded))
			.catch((err) => {
				if (!current) return;
				setMetrics([]);
				setError(err instanceof Error ? err.message : t("coach.physical.fitness.errorLoad"));
			});
		return () => {
			current = false;
		};
	}, [teamId]);

	const metric = metrics?.find((m) => m.metricId === metricId) ?? metrics?.[0] ?? null;
	const player =
		metric?.players.find((p) => p.athleteId === playerId) ??
		metric?.players.find((p) => p.points.length > 1) ??
		metric?.players[0] ??
		null;

	const download = async (shown: FitnessMetricEvolution) => {
		setDownloading(true);
		setError(null);
		try {
			const sheet = await pdfSheet(true, await a4Assets());
			evolutionSheet(sheet, { team: teamName, metric: shown });
			downloadPdf(sheet.blob(), `evolucao-${shown.code.toLowerCase()}.pdf`);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.print.error"));
		} finally {
			setDownloading(false);
		}
	};

	return (
		<section aria-label={t("coach.physical.fitness.title")} className="space-y-3">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<h3 className="text-base font-semibold text-on-surface">
					{t("coach.physical.fitness.title")}
				</h3>
				{metric && (
					<Button
						variant="outline"
						onClick={() => void download(metric)}
						loading={downloading}
						loadingText={t("coach.print.making")}
						disabled={downloading}
					>
						{t("coach.print.download")}
					</Button>
				)}
			</div>
			{error && <Alert>{error}</Alert>}
			{metrics === null && <LoadingState />}
			{metrics?.length === 0 && !error && (
				<EmptyState message={t("coach.physical.fitness.empty")} />
			)}
			{metrics && metric && player && (
				<>
					<ChipGroup
						legend={t("coach.physical.fitness.test")}
						hideLegend
						name="fitness-test"
						options={metrics.map((m) => ({ value: m.metricId, label: m.name }))}
						value={metric.metricId}
						onChange={setMetricId}
					/>
					{metric.protocolChanged && (
						<Alert tone="warning">{t("coach.physical.fitness.protocolChanged")}</Alert>
					)}
					<div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
						{/* Above the table where they stack, so choosing a player shows their chart. */}
						<div className="xl:sticky xl:top-4 xl:order-last">
							<PlayerTrendChart
								title={`${shortName(player.name)}, ${metric.name}`}
								note={[
									metric.unit && t("coach.physical.fitness.unit", { unit: metric.unit }),
									t(
										`coach.physical.fitness.${metric.higherIsBetter ? "moreBetter" : "lessBetter"}`,
									),
								]
									.filter(Boolean)
									.join(", ")}
								player={shortName(player.name)}
								points={player.points}
								averages={metric.averages}
							/>
						</div>
						<EvolutionTable
							key={metric.metricId}
							metric={metric}
							selectedId={player.athleteId}
							onSelect={setPlayerId}
						/>
					</div>
					<p className="max-w-2xl text-sm text-text-light">
						{metric.typicalError == null
							? t("coach.physical.fitness.noteSwc")
							: t("coach.physical.fitness.noteTe")}{" "}
						{t("coach.physical.fitness.noteClub")}
					</p>
				</>
			)}
		</section>
	);
}

interface EvolutionTableProps {
	readonly metric: FitnessMetricEvolution;
	readonly selectedId: string;
	readonly onSelect: (athleteId: string) => void;
}

function EvolutionTable({ metric, selectedId, onSelect }: EvolutionTableProps) {
	const decimals = decimalsIn(metric.players.flatMap((p) => p.points.map((point) => point.value)));
	const columns: SortableColumn<FitnessPlayerEvolution>[] = [
		{
			key: "name",
			label: t("coach.physical.fitness.player"),
			value: (p) => p.name,
			render: (p) => (
				<button
					type="button"
					aria-pressed={p.athleteId === selectedId}
					onClick={() => onSelect(p.athleteId)}
					className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 whitespace-nowrap text-start hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
				>
					<span aria-hidden="true">
						<Avatar initial={initials(p.name)} photoUrl={p.photoUrl} alt="" size="xs" />
					</span>
					{shortName(p.name)}
				</button>
			),
		},
		{
			key: "season",
			label: t("coach.physical.fitness.season"),
			render: (p) => (
				<span className="flex justify-center">
					<Sparkline values={p.points.map((point) => point.value)} />
				</span>
			),
		},
		{
			key: "last",
			label: [t("coach.physical.fitness.last"), metric.unit && `(${metric.unit})`]
				.filter(Boolean)
				.join(" "),
			value: lastOf,
			render: (p) => resultText(lastOf(p), decimals),
		},
		{
			key: "change",
			label: t("coach.physical.fitness.sinceFirst"),
			value: (p) => p.change,
			render: (p) => <VerdictBadge verdict={p.verdict} change={changeText(p.change)} />,
		},
		{
			key: "club",
			label: t("coach.physical.fitness.club"),
			value: (p) => p.percentile,
			render: (p) =>
				p.percentile == null
					? t("coach.physical.fitness.clubEmpty")
					: t("coach.physical.fitness.percentile", { value: String(p.percentile) }),
		},
	];
	return (
		<SortableTable
			label={`${t("coach.physical.fitness.title")}: ${metric.name}`}
			columns={columns}
			rows={metric.players}
			rowKey={(p) => p.athleteId}
			sortBy="name"
			selected={selectedId}
		/>
	);
}

function VerdictBadge({
	verdict,
	change,
}: Readonly<{ verdict: FitnessVerdict | null; change: string }>) {
	if (!change) return t("coach.physical.fitness.oneResult");
	return (
		<span className="inline-flex items-center gap-2 whitespace-nowrap">
			<Badge variant={verdict ? VERDICT_BADGE[verdict] : "gray"}>{verdictLabel(verdict)}</Badge>
			<span className="text-sm text-text-light">{change}</span>
		</span>
	);
}
