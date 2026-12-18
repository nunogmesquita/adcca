import { useEffect, useState } from "react";
import {
	fetchHalfRatings,
	RATINGS,
	type Rating,
	saveHalfRating,
	TEAM_INDICATORS,
} from "@/api/coachAnalysis";
import { fetchSeasonPlan, type TrainingBlock } from "@/api/coachPlan";
import { Alert } from "@/components/ui/Alert";
import { RatingChoice } from "@/components/ui/RatingChoice";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { blockOn } from "../../plan/seasonPlan";
import { useReferencial } from "../../referencial/useReferencial";

interface HalfRatingPanelProps {
	readonly teamId: string;
	readonly eventId: string;
	/** The game's day, to find the block in focus. */
	readonly day: string;
	readonly half: 1 | 2;
}

/** A short rating of the team at the end of a half. With no connection it simply isn't offered. */
export function HalfRatingPanel({ teamId, eventId, day, half }: HalfRatingPanelProps) {
	const readOnly = useReadOnly();
	const referencial = useReferencial();
	const [ratings, setRatings] = useState<Record<string, Rating> | null>(null);
	const [block, setBlock] = useState<TrainingBlock | null>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let cancelled = false;
		Promise.all([fetchHalfRatings(teamId), fetchSeasonPlan(teamId)])
			.then(([saved, plan]) => {
				if (cancelled) return;
				setBlock(blockOn(plan.blocks, day));
				setRatings(saved.find((r) => r.eventId === eventId && r.half === half)?.ratings ?? {});
			})
			.catch(() => undefined);
		return () => {
			cancelled = true;
		};
	}, [teamId, eventId, day, half]);

	if (!ratings) return null;

	const options = RATINGS.map((value) => ({ value, label: t(`coach.analysis.rating.${value}`) }));
	const nameOf = (code: string) =>
		referencial?.principles.find((p) => p.code === code)?.name ?? code;
	const items = [
		...TEAM_INDICATORS.map((key) => ({ key, label: t(`coach.analysis.indicator.${key}`) })),
		...(block?.principles ?? []).map((key) => ({ key, label: nameOf(key) })),
	];

	const change = async (key: string, value: Rating | null) => {
		const { [key]: _gone, ...rest } = ratings;
		const next = value ? { ...rest, [key]: value } : rest;
		setRatings(next);
		setError(null);
		try {
			await saveHalfRating(teamId, eventId, half, next);
		} catch (err) {
			setRatings(ratings);
			setError(err instanceof Error ? err.message : t("coach.analysis.error"));
		}
	};

	return (
		<section className="space-y-2 rounded-lg border border-border bg-surface p-3.5">
			<h3 className="text-base font-semibold text-on-surface">
				{t("coach.analysis.halfRating", { half: String(half) })}
			</h3>
			{error && <Alert>{error}</Alert>}
			<fieldset disabled={readOnly} className="min-w-0">
				<ul className="divide-y divide-border">
					{items.map(({ key, label }) => (
						<li
							key={key}
							className="flex flex-wrap items-center justify-between gap-2 py-1.5 text-sm"
						>
							<span className="min-w-0 text-on-surface">{label}</span>
							<RatingChoice
								label={label}
								options={options}
								value={ratings[key] ?? null}
								onChange={(value) => void change(key, value)}
							/>
						</li>
					))}
				</ul>
			</fieldset>
		</section>
	);
}
