import type { TeamChoice } from "@/api/athleteActivities";
import { t } from "@/i18n";

interface TeamChecklistProps {
	/** The sport's teams open to the athlete. */
	readonly teams: readonly TeamChoice[];
	/** The level of the activity: its own teams come first. */
	readonly level: string;
	/** Whether the athlete plays up in that level, so it is not their own and others may be below it. */
	readonly playsUp: boolean;
	readonly picked: readonly string[];
	readonly onChange: (picked: string[]) => void;
	/** Says why the level has none to pick. */
	readonly emptyMessage: string;
}

/** The teams an athlete plays for in one activity: any number, playing up in other levels included. */
export function TeamChecklist({
	teams,
	level,
	playsUp,
	picked,
	onChange,
	emptyMessage,
}: TeamChecklistProps) {
	const own = teams.filter((team) => team.level === level);
	const others = teams.filter((team) => team.level !== level);

	const group = (options: readonly TeamChoice[]) =>
		options.map((team) => (
			<label key={team.teamId} className="flex min-h-11 cursor-pointer items-center gap-2.5">
				<input
					type="checkbox"
					className="checkbox-primary"
					checked={picked.includes(team.teamId)}
					onChange={(e) =>
						onChange(
							e.target.checked
								? [...picked, team.teamId]
								: picked.filter((id) => id !== team.teamId),
						)
					}
				/>
				<span className="text-on-surface">
					{team.name}
					{team.level !== level && team.level !== team.name && (
						<>
							{" "}
							<span className="text-sm text-text-light">({team.level})</span>
						</>
					)}
				</span>
			</label>
		));

	return (
		<fieldset className="min-w-0">
			<legend className="text-label text-on-surface-variant">
				{t("admin.athletes.activities.form.teams")}
			</legend>
			{own.length > 0 ? (
				<>
					<p className="mt-0.5 text-sm text-text-light">
						{t(playsUp ? "admin.athletes.teams.pickedLevel" : "admin.athletes.teams.ownLevel", {
							level,
						})}
					</p>
					{group(own)}
				</>
			) : (
				<p className="mt-0.5 text-sm text-text-light">{emptyMessage}</p>
			)}
			{others.length > 0 && (
				<>
					<p className="mt-1.5 text-sm text-text-light">
						{t(
							playsUp ? "admin.athletes.teams.otherThanPicked" : "admin.athletes.teams.otherLevels",
						)}
					</p>
					{group(others)}
				</>
			)}
		</fieldset>
	);
}
