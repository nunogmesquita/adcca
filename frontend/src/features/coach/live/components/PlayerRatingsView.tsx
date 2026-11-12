import { useEffect, useState } from "react";
import {
	fetchPlayerRatings,
	type PlayerRating,
	RATINGS,
	type Rating,
	savePlayerRating,
} from "@/api/coachAnalysis";
import type { SquadAthlete } from "@/api/coachTeams";
import { NIVELS, type Nivel } from "@/api/teams";
import { Alert } from "@/components/ui/Alert";
import { ChipGroup } from "@/components/ui/ChipGroup";
import { RatingChoice } from "@/components/ui/RatingChoice";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { shortName } from "@/utils/shortName";
import { useReferencial } from "../../referencial/useReferencial";

const ROUNDS = ["1", "2", "3"] as const;

interface PlayerRatingsViewProps {
	readonly teamId: string;
	readonly squad: readonly SquadAthlete[];
	/** The team's level: princípios above it aren't rated yet. */
	readonly nivel: Nivel | null;
}

/** Each player on each princípio, two or three times a season. For the staff only. */
export function PlayerRatingsView({ teamId, squad, nivel }: PlayerRatingsViewProps) {
	const referencial = useReferencial();
	const readOnly = useReadOnly();
	const [ratings, setRatings] = useState<PlayerRating[]>([]);
	const [round, setRound] = useState<(typeof ROUNDS)[number]>("1");
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		fetchPlayerRatings(teamId)
			.then(setRatings)
			.catch((err) => setError(err instanceof Error ? err.message : t("coach.analysis.error")));
	}, [teamId]);

	const reach = NIVELS.indexOf(nivel ?? "ESPECIALIZACAO");
	const principles = referencial?.principles.filter((p) => NIVELS.indexOf(p.nivel) <= reach) ?? [];
	const options = RATINGS.map((value) => ({ value, label: t(`coach.analysis.rating.${value}`) }));

	const ratingOf = (athleteId: string, principle: string) =>
		ratings.find(
			(r) => r.athleteId === athleteId && r.principle === principle && r.round === Number(round),
		)?.rating ?? null;

	const change = async (athleteId: string, principle: string, rating: Rating | null) => {
		const before = ratings;
		const key = { athleteId, principle, round: Number(round) };
		const others = ratings.filter(
			(r) => !(r.athleteId === athleteId && r.principle === principle && r.round === key.round),
		);
		setRatings(rating ? [...others, { ...key, rating }] : others);
		setError(null);
		try {
			await savePlayerRating(teamId, { ...key, rating });
		} catch (err) {
			setRatings(before);
			setError(err instanceof Error ? err.message : t("coach.analysis.error"));
		}
	};

	return (
		<section aria-label={t("coach.analysis.ratings")} className="space-y-3">
			<p className="text-sm text-text-light">{t("coach.analysis.ratingsHint")}</p>
			{error && <Alert>{error}</Alert>}
			<ChipGroup
				legend={t("coach.analysis.round")}
				name="rating-round"
				value={round}
				options={ROUNDS.map((value) => ({
					value,
					label: t("coach.analysis.roundNumber", { number: value }),
				}))}
				onChange={setRound}
			/>
			<div className="overflow-x-auto border border-border bg-surface">
				<table className="w-full text-sm">
					<thead className="text-[13px] text-text-light">
						<tr>
							<th scope="col" className="sticky left-0 bg-surface p-2 text-left font-medium">
								{t("coach.stats.player")}
							</th>
							{principles.map((principle) => (
								<th key={principle.code} scope="col" className="p-2 text-center font-medium">
									{principle.name}
								</th>
							))}
						</tr>
					</thead>
					<tbody className="divide-y divide-border">
						{squad.map((athlete) => (
							<tr key={athlete.athleteId}>
								<th
									scope="row"
									className="sticky left-0 bg-surface p-2 text-left font-medium text-on-surface"
								>
									{shortName(athlete.name)}
								</th>
								{principles.map((principle) => (
									<td key={principle.code} className="p-1.5 text-center">
										<RatingChoice
											label={`${athlete.name}, ${principle.name}`}
											options={options}
											value={ratingOf(athlete.athleteId, principle.code)}
											disabled={readOnly}
											onChange={(rating) => void change(athlete.athleteId, principle.code, rating)}
										/>
									</td>
								))}
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</section>
	);
}
