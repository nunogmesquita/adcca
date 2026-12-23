import { useEffect, useMemo, useState } from "react";
import type { PlannedTraining } from "@/api/coachPlans";
import type { ImportSource } from "@/api/coachTeams";
import { SearchField } from "@/components/form/SearchField";
import { SelectField } from "@/components/form/SelectField";
import { Alert, Button, EmptyState, LoadingState } from "@/components/ui";
import { t } from "@/i18n";
import { formatMonth } from "@/utils/dateUtils";
import { foldText } from "@/utils/foldText";
import { lisbonParts } from "../calendar/calendarDates";
import { dayTitle } from "./CalendarAgenda";

export interface TrainingSourceListProps {
	/** The team being planned: its own trainings are the ones shown first. */
	readonly teamId: string;
	/** The training being planned, which is never its own base. */
	readonly eventId: string;
	readonly loadTeams: () => Promise<ImportSource[]>;
	readonly loadTrainings: (sourceTeamId: string) => Promise<PlannedTraining[]>;
	readonly onUseTraining: (sourceTeamId: string, training: PlannedTraining) => Promise<void>;
}

const message = (err: unknown) =>
	err instanceof Error ? err.message : t("coach.plan.base.errorLoad");

/** The planned trainings of any team of the sport, newest first, to start another one from. */
export function TrainingSourceList({
	teamId,
	eventId,
	loadTeams,
	loadTrainings,
	onUseTraining,
}: TrainingSourceListProps) {
	const [teams, setTeams] = useState<ImportSource[] | null>(null);
	const [source, setSource] = useState(teamId);
	const [trainings, setTrainings] = useState<PlannedTraining[] | null>(null);
	const [search, setSearch] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let current = true;
		loadTeams()
			.then((found) => {
				if (!current) return;
				setTeams(found);
				// A team with nothing planned yet starts on the first that has.
				if (!found.some((team) => team.teamId === teamId)) {
					setSource(found[0]?.teamId ?? teamId);
				}
			})
			.catch((err) => {
				if (!current) return;
				setTeams([]);
				setError(message(err));
			});
		return () => {
			current = false;
		};
	}, [loadTeams, teamId]);

	const known = teams?.some((team) => team.teamId === source) ?? false;
	useEffect(() => {
		if (!known) return;
		let current = true;
		setTrainings(null);
		loadTrainings(source)
			.then((found) => {
				if (current) setTrainings(found);
			})
			.catch((err) => {
				if (!current) return;
				setTrainings([]);
				setError(message(err));
			});
		return () => {
			current = false;
		};
	}, [loadTrainings, source, known]);

	const months = useMemo(() => {
		const wanted = foldText(search.trim());
		const byMonth = new Map<string, PlannedTraining[]>();
		for (const training of trainings ?? []) {
			if (training.eventId === eventId) continue;
			if (!foldText(training.objectives.join(" ")).includes(wanted)) continue;
			const month = lisbonParts(training.startsAt).date.slice(0, 7);
			byMonth.set(month, [...(byMonth.get(month) ?? []), training]);
		}
		return byMonth;
	}, [trainings, search, eventId]);

	if (teams === null) return <LoadingState />;
	if (teams.length === 0) {
		return error ? <Alert>{error}</Alert> : <EmptyState message={t("coach.plan.base.empty")} />;
	}

	const use = async (training: PlannedTraining) => {
		setBusy(true);
		setError(null);
		try {
			await onUseTraining(source, training);
		} catch (err) {
			setError(message(err));
			setBusy(false);
		}
	};

	return (
		<div className="space-y-3">
			{error && <Alert>{error}</Alert>}
			<div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2">
				<SelectField
					label={t("coach.plan.base.team")}
					value={source}
					onChange={setSource}
					options={teams.map((team) => ({
						value: team.teamId,
						label: `${team.teamName} · ${team.level} · ${team.season}`,
					}))}
				/>
				<SearchField
					showLabel
					label={t("coach.plan.base.search")}
					placeholder={t("coach.plan.base.searchPlaceholder")}
					value={search}
					onChange={setSearch}
				/>
			</div>
			{trainings === null ? (
				<LoadingState />
			) : months.size === 0 ? (
				<EmptyState message={t(`coach.plan.base.${search ? "noMatch" : "empty"}`)} />
			) : (
				<div className="max-h-[50vh] overflow-y-auto border border-border">
					{[...months].map(([month, found]) => (
						<section key={month} aria-label={formatMonth(month, "long")}>
							<h3 className="sticky top-0 bg-surface-dim px-3 py-1.5 text-sm font-semibold text-text-light first-letter:uppercase">
								{formatMonth(month, "long")}
							</h3>
							<ul className="divide-y divide-border">
								{found.map((training) => {
									const day = dayTitle(lisbonParts(training.startsAt).date);
									const name =
										training.utNumber == null
											? day
											: `${t("coach.calendar.utLabel", { number: String(training.utNumber) })} · ${day}`;
									return (
										<li
											key={training.eventId}
											className="flex items-center justify-between gap-3 px-3 py-2"
										>
											<span className="min-w-0 text-sm">
												<span className="block font-medium text-on-surface">{name}</span>
												{training.objectives.length > 0 && (
													<span className="line-clamp-2 text-on-surface-variant">
														{training.objectives.join("; ")}
													</span>
												)}
												<span className="block text-text-light">
													{t("coach.plan.templates.meta", {
														count: String(training.exerciseCount),
														minutes: String(training.totalMinutes),
													})}
												</span>
											</span>
											<Button
												variant="outline"
												disabled={busy}
												aria-label={`${t("coach.plan.templates.use")}: ${name}`}
												onClick={() => void use(training)}
											>
												{t("coach.plan.templates.use")}
											</Button>
										</li>
									);
								})}
							</ul>
						</section>
					))}
				</div>
			)}
		</div>
	);
}
