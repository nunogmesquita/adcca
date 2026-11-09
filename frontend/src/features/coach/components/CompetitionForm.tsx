import type React from "react";
import { useState } from "react";
import type { CompetitionUpdate, TeamCompetition } from "@/api/coachTeams";
import { Field } from "@/components/form/Field";
import { Alert, Button } from "@/components/ui";
import { t } from "@/i18n";

const COUNTS = [
	{ key: "serie", label: "coach.competition.serie" },
	{ key: "position", label: "coach.competition.position" },
	{ key: "points", label: "coach.competition.points" },
	{ key: "gamesPlayed", label: "coach.competition.gamesPlayed" },
	{ key: "wins", label: "coach.competition.wins" },
	{ key: "draws", label: "coach.competition.draws" },
	{ key: "losses", label: "coach.competition.losses" },
	{ key: "goalsFor", label: "coach.competition.goalsFor" },
	{ key: "goalsAgainst", label: "coach.competition.goalsAgainst" },
] as const;

type CountKey = (typeof COUNTS)[number]["key"];
type CountLabel =
	| (typeof COUNTS)[number]["label"]
	| "coach.competition.setsWon"
	| "coach.competition.setsLost";

const SET_LABELS: Partial<Record<CountKey, CountLabel>> = {
	goalsFor: "coach.competition.setsWon",
	goalsAgainst: "coach.competition.setsLost",
};
/** Série and position are optional; everything else starts at 0. */
const OPTIONAL: ReadonlySet<CountKey> = new Set(["serie", "position"]);

interface CompetitionFormProps {
	initial: TeamCompetition | null;
	saving: boolean;
	/** Why the last save failed, shown above the buttons. */
	error?: string | null;
	onSave: (data: CompetitionUpdate) => void;
	onCancel: () => void;
	/** Volleyball: no draws, and sets won and lost in place of goals. */
	sets?: boolean;
}

const count = (value: string) => Math.max(0, Number.parseInt(value, 10) || 0);
const optionalCount = (value: string) => (value === "" ? null : count(value));

/** Standings entered by hand: name, position and the season's results. */
export function CompetitionForm({
	initial,
	saving,
	error,
	onSave,
	onCancel,
	sets = false,
}: Readonly<CompetitionFormProps>) {
	const fields = COUNTS.filter((c) => !sets || c.key !== "draws").map((c) => ({
		...c,
		label: (sets ? (SET_LABELS[c.key] ?? c.label) : c.label) as CountLabel,
	}));
	const [name, setName] = useState(initial?.competitionName ?? "");
	const [counts, setCounts] = useState<Record<CountKey, string>>(() => {
		const start = {} as Record<CountKey, string>;
		for (const { key } of COUNTS) {
			start[key] = initial?.[key]?.toString() ?? (OPTIONAL.has(key) ? "" : "0");
		}
		return start;
	});
	const [opponents, setOpponents] = useState(initial?.nextOpponents.join(", ") ?? "");

	function handleSubmit(e: React.SyntheticEvent) {
		e.preventDefault();
		if (!name.trim()) return;
		onSave({
			competitionName: name.trim(),
			serie: optionalCount(counts.serie),
			position: optionalCount(counts.position),
			points: count(counts.points),
			gamesPlayed: count(counts.gamesPlayed),
			wins: count(counts.wins),
			draws: count(counts.draws),
			losses: count(counts.losses),
			goalsFor: count(counts.goalsFor),
			goalsAgainst: count(counts.goalsAgainst),
			nextOpponents: opponents
				.split(",")
				.map((s) => s.trim())
				.filter(Boolean),
		});
	}

	return (
		<form onSubmit={handleSubmit}>
			<h3 className="mb-4 text-sm font-semibold text-on-surface">
				{initial ? t("coach.competition.editTitle") : t("coach.competition.createTitle")}
			</h3>

			<div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
				<div className="col-span-2 sm:col-span-3">
					<Field
						label={t("coach.competition.name")}
						value={name}
						onChange={setName}
						required
						maxLength={255}
						placeholder={t("coach.competition.namePlaceholder")}
					/>
				</div>
				{fields.map(({ key, label }) => (
					<Field
						key={key}
						label={t(label)}
						type="number"
						min="0"
						step="1"
						value={counts[key]}
						onChange={(value) => setCounts((prev) => ({ ...prev, [key]: value }))}
					/>
				))}
				<div className="col-span-2 sm:col-span-3">
					<Field
						label={`${t("coach.competition.nextOpponents")} (${t("coach.competition.nextOpponentsHint")})`}
						value={opponents}
						onChange={setOpponents}
						placeholder={t("coach.competition.opponentPlaceholder")}
					/>
				</div>
			</div>

			{error && <Alert className="mt-4">{error}</Alert>}

			<div className="mt-4 flex gap-2">
				<Button
					type="submit"
					size="sm"
					loading={saving}
					loadingText={t("coach.competition.saving")}
					disabled={saving || !name.trim()}
				>
					{t("coach.competition.save")}
				</Button>
				<Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={saving}>
					{t("coach.competition.cancel")}
				</Button>
			</div>
		</form>
	);
}
