import type { ExerciseDetails } from "@/api/coachLibrary";
import { ACTION_GROUPINGS, type PlaySide } from "@/api/coachReferencial";
import { MultiSelectChips } from "@/components/ui/MultiSelectChips";
import { t } from "@/i18n";
import { useReferencial } from "../referencial/useReferencial";

interface ExerciseTagsProps {
	readonly details: ExerciseDetails;
	readonly onChange: (details: ExerciseDetails) => void;
	readonly disabled?: boolean;
	/** False for sports without the futsal referencial: nothing is asked. */
	readonly referencial?: boolean;
}

const SIDES: readonly PlaySide[] = ["OFFENSIVE", "DEFENSIVE"];

/** What an exercise trains, in the Referencial's words. Fundamentos follow the chosen princípios. */
export function ExerciseTags({
	details,
	onChange,
	disabled,
	referencial: withReferencial = true,
}: ExerciseTagsProps) {
	const referencial = useReferencial();
	if (!withReferencial) return null;
	if (!referencial) return null;

	const chosen = referencial.principles.filter((p) => details.principles.includes(p.code));
	const offered = new Set(chosen.flatMap((p) => p.fundamentos));
	const fundamentos = referencial.fundamentos.filter((f) => offered.has(f.code));
	const nameOf = new Map(
		[...referencial.principles, ...referencial.fundamentos, ...referencial.actions].map((item) => [
			item.code,
			item.name,
		]),
	);
	const labelOf = (code: string) => nameOf.get(code) ?? code;

	const choosePrinciples = (codes: string[]) => {
		const kept = new Set(
			referencial.principles.filter((p) => codes.includes(p.code)).flatMap((p) => p.fundamentos),
		);
		onChange({
			...details,
			principles: codes,
			fundamentos: details.fundamentos.filter((code) => kept.has(code)),
		});
	};

	// The complex collective actions (systems, set plays...) are not something an exercise is tagged with.
	const groupings = ACTION_GROUPINGS.filter(
		(grouping) =>
			grouping !== "COLLECTIVE_COMPLEX" && (grouping === "GOALKEEPER") === details.goalkeeper,
	);

	return (
		<div className="space-y-6 sm:col-span-2">
			{!details.goalkeeper && (
				<section className="space-y-2">
					<h3 className="text-sm font-semibold text-on-surface">
						{t("coach.library.details.principles")}
					</h3>
					<div className="grid gap-4 sm:grid-cols-2">
						{SIDES.map((side) => {
							const ofSide = referencial.principles
								.filter((p) => p.side === side)
								.map((p) => p.code);
							return (
								<MultiSelectChips
									key={side}
									label={t(`coach.referencial.side.${side}`)}
									options={ofSide}
									labelOf={labelOf}
									selected={details.principles.filter((code) => ofSide.includes(code))}
									onChange={(codes) =>
										choosePrinciples([
											...details.principles.filter((code) => !ofSide.includes(code)),
											...codes,
										])
									}
									disabled={disabled}
								/>
							);
						})}
					</div>
				</section>
			)}
			{fundamentos.length > 0 && (
				<MultiSelectChips
					label={t("coach.library.details.fundamentos")}
					options={fundamentos.map((f) => f.code)}
					labelOf={labelOf}
					selected={details.fundamentos}
					onChange={(codes) => onChange({ ...details, fundamentos: codes })}
					disabled={disabled}
				/>
			)}
			<section className="space-y-2">
				<h3 className="text-sm font-semibold text-on-surface">
					{t("coach.library.details.actions")}
				</h3>
				<div className="grid gap-4 sm:grid-cols-2">
					{groupings.map((grouping) => {
						const ofGrouping = referencial.actions
							.filter((a) => a.grouping === grouping)
							.map((a) => a.code);
						if (ofGrouping.length === 0) return null;
						return (
							<MultiSelectChips
								key={grouping}
								label={t(`coach.referencial.grouping.${grouping}`)}
								options={ofGrouping}
								labelOf={labelOf}
								selected={details.actions.filter((code) => ofGrouping.includes(code))}
								onChange={(codes) =>
									onChange({
										...details,
										actions: [
											...details.actions.filter((code) => !ofGrouping.includes(code)),
											...codes,
										],
									})
								}
								disabled={disabled}
							/>
						);
					})}
				</div>
			</section>
		</div>
	);
}
