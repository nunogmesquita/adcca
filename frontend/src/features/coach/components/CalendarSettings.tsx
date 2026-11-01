import { useState } from "react";
import type { Blackout, TeamSeasonSettings } from "@/api/coachCalendar";
import { Field } from "@/components/form/Field";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ToggleSwitch } from "@/components/ui/ToggleSwitch";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { TrainingPeriodForm } from "./TrainingPeriodForm";

interface CalendarSettingsProps {
	readonly settings: TeamSeasonSettings;
	/** Only the days this team skips, not the club's holidays and breaks. */
	readonly teamBlackouts: readonly Blackout[];
	readonly onSavePeriod: (period: { start: string; end: string }) => Promise<void>;
	/** Adds the trainings the schedule gives that are missing. */
	readonly onGenerate: () => Promise<void>;
	readonly onAddBlackout: (blackout: {
		name: string;
		startDate: string;
		endDate: string;
	}) => Promise<void>;
	readonly onRemoveBlackout: (id: string) => Promise<void>;
	/** Turns the wellness questions on the attendance sheet on or off; left out below U15. */
	readonly onToggleWellness?: (enabled: boolean) => Promise<void>;
}

/** The training period, "generate the missing trainings", and the days this team doesn't train. */
export function CalendarSettings({
	settings,
	teamBlackouts,
	onSavePeriod,
	onGenerate,
	onAddBlackout,
	onRemoveBlackout,
	onToggleWellness,
}: CalendarSettingsProps) {
	const [name, setName] = useState("");
	const [from, setFrom] = useState("");
	const [to, setTo] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const run = async (action: () => Promise<void>) => {
		setBusy(true);
		setError(null);
		try {
			await action();
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.calendar.errorSave"));
		} finally {
			setBusy(false);
		}
	};

	const validBlackout = name.trim() !== "" && from !== "" && to !== "" && to >= from;

	return (
		<details className="rounded-xl border border-border bg-surface">
			<summary className="flex min-h-12 cursor-pointer items-center px-4 text-sm font-medium text-on-surface">
				{t("coach.calendar.trainingPeriod")}
				<span className="ml-2 font-normal text-text-light">
					{formatDate(settings.trainingStart)} – {formatDate(settings.trainingEnd)}
				</span>
			</summary>
			<div className="space-y-6 border-t border-border p-4">
				{onToggleWellness && (
					<div className="flex items-start justify-between gap-4">
						<div>
							<p className="text-sm font-medium text-on-surface">{t("coach.calendar.wellness")}</p>
							<p className="text-xs text-text-light">{t("coach.calendar.wellnessHint")}</p>
						</div>
						<ToggleSwitch
							size="md"
							aria-label={t("coach.calendar.wellness")}
							checked={settings.wellnessEnabled}
							disabled={busy}
							onChange={(enabled) => run(() => onToggleWellness(enabled))}
						/>
					</div>
				)}

				<div className="space-y-3">
					<TrainingPeriodForm
						initialStart={settings.trainingStart}
						initialEnd={settings.trainingEnd}
						submitLabel={t("coach.calendar.savePeriod")}
						onSubmit={onSavePeriod}
					/>
					<Button variant="outline" onClick={() => run(onGenerate)} disabled={busy}>
						{t("coach.calendar.generateMissing")}
					</Button>
				</div>

				<div className="space-y-3">
					<h3 className="text-sm font-semibold text-on-surface">
						{t("coach.calendar.blackoutsTitle")}
					</h3>
					{error && <Alert>{error}</Alert>}
					{teamBlackouts.length > 0 && (
						<ul className="divide-y divide-border rounded-lg border border-border">
							{teamBlackouts.map((b) => (
								<li
									key={b.id}
									className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
								>
									<span className="min-w-0">
										<span className="block truncate font-medium text-on-surface">{b.name}</span>
										<span className="text-xs text-text-light">
											{formatDate(b.startDate)} – {formatDate(b.endDate)}
										</span>
									</span>
									<button
										type="button"
										onClick={() => run(() => onRemoveBlackout(b.id))}
										disabled={busy}
										className="min-h-11 cursor-pointer px-2 text-sm font-medium text-primary hover:underline disabled:opacity-50"
									>
										{t("coach.calendar.blackoutRemove")}
									</button>
								</li>
							))}
						</ul>
					)}
					<form
						onSubmit={(e) => {
							e.preventDefault();
							if (!validBlackout) return;
							void run(async () => {
								await onAddBlackout({ name: name.trim(), startDate: from, endDate: to });
								setName("");
								setFrom("");
								setTo("");
							});
						}}
						className="space-y-3"
					>
						<Field
							label={t("coach.calendar.blackoutName")}
							value={name}
							onChange={setName}
							maxLength={100}
						/>
						<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
							<Field
								label={t("coach.calendar.blackoutFrom")}
								type="date"
								value={from}
								onChange={setFrom}
							/>
							<Field
								label={t("coach.calendar.blackoutTo")}
								type="date"
								value={to}
								onChange={setTo}
								min={from}
							/>
						</div>
						<Button type="submit" variant="outline" disabled={busy || !validBlackout}>
							{t("coach.calendar.blackoutSave")}
						</Button>
					</form>
				</div>
			</div>
		</details>
	);
}
