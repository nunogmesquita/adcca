import { useEffect, useState } from "react";
import { NumberInput } from "@/components/form/NumberInput";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import type { Team } from "../live/liveGame";
import type { GameStats } from "../live/liveStats";
import {
	OVERRIDABLE,
	type OverridableStat,
	overrideKey,
	recordedValue,
	type StatOverrides,
} from "../live/statOverrides";

interface StatTotalsEditorProps {
	/** What the live record counted. */
	readonly recorded: GameStats;
	readonly overrides: StatOverrides;
	readonly teamName: string;
	readonly opponent: string;
	/** Saves the whole set of corrections; a rejection is shown under the table. */
	readonly onSave: (overrides: StatOverrides) => Promise<void>;
}

const MAX = 999;
const SIDES: { team: Team; side: "us" | "them" }[] = [
	{ team: "US", side: "us" },
	{ team: "THEM", side: "them" },
];

/**
 * After the game: each team's totals as numbers to correct. A number typed over the recorded one
 * is kept as a correction; "repor" brings back what was recorded. Goals are not here.
 */
export function StatTotalsEditor({
	recorded,
	overrides,
	teamName,
	opponent,
	onSave,
}: StatTotalsEditorProps) {
	const readOnly = useReadOnly();
	const [draft, setDraft] = useState<StatOverrides>(overrides);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [saved, setSaved] = useState(false);
	// Saved or loaded from the server: start again from what it holds.
	useEffect(() => setDraft(overrides), [overrides]);

	const shownValue = (team: Team, side: "us" | "them", stat: OverridableStat) =>
		draft[overrideKey(team, stat)] ?? recordedValue(recorded[side], stat);
	const set = (team: Team, side: "us" | "them", stat: OverridableStat, value: number) => {
		const key = overrideKey(team, stat);
		const next = { ...draft };
		if (value === recordedValue(recorded[side], stat)) delete next[key];
		else next[key] = value;
		setDraft(next);
		setSaved(false);
	};
	const reset = (key: string) => {
		const next = { ...draft };
		delete next[key];
		setDraft(next);
		setSaved(false);
	};
	const changed = JSON.stringify(sorted(draft)) !== JSON.stringify(sorted(overrides));

	const submit = async () => {
		setSaving(true);
		setError(null);
		try {
			await onSave(draft);
			setSaved(true);
		} catch (err) {
			setError(errorMessage(err, t("coach.stats.correctionError")));
		} finally {
			setSaving(false);
		}
	};

	return (
		<section aria-label={t("coach.stats.totals")} className="space-y-3">
			<div>
				<h3 className="text-sm font-semibold text-on-surface">{t("coach.stats.totals")}</h3>
				<p className="text-xs text-text-light">{t("coach.stats.totalsHint")}</p>
			</div>
			<div className="overflow-x-auto rounded-lg border border-border">
				<table className="w-full text-sm">
					<thead className="bg-surface-container text-xs">
						<tr>
							<th scope="col" className="px-3 py-2 text-left font-medium text-text-light" />
							<th scope="col" className="px-3 py-2 font-semibold text-status-success-text">
								{teamName}
							</th>
							<th scope="col" className="px-3 py-2 font-semibold text-status-danger-text">
								{opponent}
							</th>
						</tr>
					</thead>
					<tbody className="divide-y divide-border">
						{OVERRIDABLE.map((stat) => (
							<tr key={stat}>
								<th scope="row" className="px-3 py-2 text-left font-normal text-text-light">
									{t(`coach.stats.stat.${stat}`)}
								</th>
								{SIDES.map(({ team, side }) => {
									const key = overrideKey(team, stat);
									const label = `${t(`coach.stats.stat.${stat}`)}, ${team === "US" ? teamName : opponent}`;
									return (
										<td key={team} className="px-3 py-2 text-center">
											<div className="inline-flex flex-col items-center gap-1">
												<NumberInput
													aria-label={label}
													value={shownValue(team, side, stat)}
													min={0}
													max={MAX}
													disabled={readOnly}
													onChange={(value) => set(team, side, stat, value)}
													className="h-11 w-20 rounded-lg border border-border bg-surface text-center tabular-nums"
												/>
												{draft[key] != null && !readOnly && (
													<button
														type="button"
														onClick={() => reset(key)}
														className="text-xs font-medium text-primary hover:underline"
													>
														{t("coach.stats.resetTo", {
															value: String(recordedValue(recorded[side], stat)),
														})}
													</button>
												)}
											</div>
										</td>
									);
								})}
							</tr>
						))}
					</tbody>
				</table>
			</div>
			{error && <Alert>{error}</Alert>}
			{!readOnly && (
				<div className="flex items-center justify-end gap-3">
					{saved && (
						<span className="text-sm text-status-success-text">{t("coach.stats.totalsSaved")}</span>
					)}
					<Button
						onClick={() => void submit()}
						loading={saving}
						loadingText={t("common.saving")}
						disabled={!changed || saving}
					>
						{t("coach.stats.saveTotals")}
					</Button>
				</div>
			)}
		</section>
	);
}

function sorted(overrides: StatOverrides): [string, number][] {
	return Object.entries(overrides).sort(([a], [b]) => a.localeCompare(b));
}
