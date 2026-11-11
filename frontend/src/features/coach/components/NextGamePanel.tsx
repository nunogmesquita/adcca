import { type FormEvent, useEffect, useState } from "react";
import type { TeamEvent } from "@/api/coachCalendar";
import type { GameLogistics } from "@/api/coachPlan";
import { Field } from "@/components/form/Field";
import { SelectField } from "@/components/form/SelectField";
import { EmptyState } from "@/components/ui";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { t } from "@/i18n";
import { lisbonParts } from "../calendar/calendarDates";
import { dayTitle } from "./CalendarAgenda";

interface NextGamePanelProps {
	/** Null when the month has no game left. */
	readonly game: TeamEvent | null;
	readonly readOnly?: boolean;
	/** The tactics the team plays; left out below the age that uses them. */
	readonly tactics?: readonly string[];
	readonly onSave: (logistics: GameLogistics) => Promise<void>;
}

/** "Quando jogamos": day, time and place of the next game, and what it asks of the day around it. */
export function NextGamePanel({ game, readOnly, tactics = [], onSave }: NextGamePanelProps) {
	const details = game?.game;
	const [travel, setTravel] = useState("");
	const [trains, setTrains] = useState("");
	const [meal, setMeal] = useState("");
	const [tactic, setTactic] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		setTravel(details?.travel ?? "");
		setMeal(details?.meal ?? "");
		setTactic(details?.plannedTactic ?? "");
		setTrains(details?.trainsOnDay == null ? "" : String(details.trainsOnDay));
	}, [details]);

	if (!game || !details) {
		return <EmptyState variant="section" message={t("coach.yearPlan.noGame")} />;
	}

	const { date, time } = lisbonParts(game.startsAt);
	const place = [details.venue ?? game.location, t(`coach.yearPlan.${details.homeAway}`)]
		.filter(Boolean)
		.join(", ");

	const submit = async (event: FormEvent) => {
		event.preventDefault();
		setBusy(true);
		setError(null);
		try {
			await onSave({
				travel: travel || null,
				trainsOnDay: trains === "" ? null : trains === "true",
				meal: meal || null,
				plannedTactic: tactic || null,
			});
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.yearPlan.errorSave"));
		} finally {
			setBusy(false);
		}
	};

	return (
		<div className="space-y-3">
			<section aria-label={t("coach.yearPlan.whenWePlay")} className="flex flex-col gap-0.5">
				<h2 className="bg-primary p-3 font-display text-3xl font-extrabold uppercase leading-none text-white">
					{t("coach.yearPlan.whenWePlay")}
				</h2>
				{[
					["bg-navy", t("coach.yearPlan.day"), dayTitle(date)],
					["bg-navy-light", t("coach.yearPlan.time"), time.replace(":", "h")],
					["bg-navy-light/85", t("coach.yearPlan.place"), place],
				].map(([tone, label, value]) => (
					<p
						key={label}
						className={`px-3 py-2 text-[15px] font-bold leading-tight text-white ${tone}`}
					>
						<small className="block text-xs font-medium text-white/85">{label}</small>
						<span className="first-letter:uppercase">{value}</span>
					</p>
				))}
			</section>
			<form onSubmit={submit} className="space-y-3 border border-border bg-surface p-3.5">
				<h3 className="text-base font-semibold text-on-surface">{t("coach.yearPlan.logistics")}</h3>
				{error && <Alert>{error}</Alert>}
				<Field
					label={t("coach.yearPlan.travel")}
					value={travel}
					onChange={setTravel}
					maxLength={160}
				/>
				<SelectField
					label={t("coach.yearPlan.trainsOnDay")}
					value={trains}
					nullable
					nullLabel="—"
					disabled={readOnly}
					options={[
						{ value: "true", label: t("common.yes") },
						{ value: "false", label: t("common.no") },
					]}
					onChange={setTrains}
				/>
				<Field label={t("coach.yearPlan.meal")} value={meal} onChange={setMeal} maxLength={160} />
				{tactics.length > 0 && (
					<SelectField
						label={t("coach.yearPlan.plannedTactic")}
						value={tactic}
						nullable
						nullLabel="—"
						disabled={readOnly}
						options={tactics.map((value) => ({ value, label: value }))}
						onChange={setTactic}
					/>
				)}
				{!readOnly && (
					<Button type="submit" variant="outline" size="sm" disabled={busy}>
						{t("coach.yearPlan.saveLogistics")}
					</Button>
				)}
			</form>
		</div>
	);
}
