import { useEffect, useState } from "react";
import { fetchCompetitions, type TeamCompetition } from "@/api/coachTeams";
import { SelectField } from "@/components/form/SelectField";
import { t } from "@/i18n";
import type { SeasonFilter } from "../live/seasonFilter";

interface SeasonFilterSelectProps {
	readonly teamId: string;
	readonly value: SeasonFilter;
	/** The competitions games were in: only those are offered. */
	readonly used: ReadonlySet<string>;
	readonly onChange: (filter: SeasonFilter) => void;
}

const label = (c: TeamCompetition) => (c.phase ? `${c.name} · ${c.phase}` : c.name);

/** Which games the season's numbers count: all, official, friendlies, or one competition. */
export function SeasonFilterSelect({ teamId, value, used, onChange }: SeasonFilterSelectProps) {
	const [competitions, setCompetitions] = useState<TeamCompetition[]>([]);
	useEffect(() => {
		fetchCompetitions(teamId)
			.then(setCompetitions)
			.catch(() => undefined);
	}, [teamId]);

	return (
		<div className="max-w-xs">
			<SelectField
				label={t("coach.season.filter")}
				value={value}
				options={[
					{ value: "ALL", label: t("coach.season.filterAll") },
					{ value: "OFFICIAL", label: t("coach.season.filterOfficial") },
					{ value: "FRIENDLY", label: t("coach.season.filterFriendly") },
					...competitions
						.filter((c) => used.has(c.id))
						.map((c) => ({ value: `C:${c.id}`, label: label(c) })),
				]}
				onChange={(next) => onChange(next as SeasonFilter)}
			/>
		</div>
	);
}
