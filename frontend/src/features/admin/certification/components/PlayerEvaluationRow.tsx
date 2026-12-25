import type { EvaluatedPlayer, PlayerEvaluation } from "@/api/certification";
import { TextAreaField } from "@/components/form/TextAreaField";
import { RatingChoice } from "@/components/ui/RatingChoice";
import { t } from "@/i18n";
import { type Trait, traitLabel } from "../traits";

const SCALE = ["1", "2", "3", "4", "5"].map((value) => ({ value, label: value }));
const MAX_COMMENT = 500;

interface PlayerEvaluationRowProps {
	readonly player: EvaluatedPlayer;
	readonly traits: readonly Trait[];
	readonly value: PlayerEvaluation;
	readonly disabled: boolean;
	readonly onChange: (value: PlayerEvaluation) => void;
}

/** One player of the squad: how often they came, each trait from 1 to 5, and a short comment. */
export function PlayerEvaluationRow({
	player,
	traits,
	value,
	disabled,
	onChange,
}: PlayerEvaluationRowProps) {
	return (
		<li className="space-y-3 border-b border-outline-variant py-5">
			<div className="flex flex-wrap items-baseline gap-x-3">
				<h2 className="text-base font-semibold text-on-surface">
					{player.jerseyNumber !== null && `${player.jerseyNumber}. `}
					{player.name}
				</h2>
				<p className="text-sm text-text-light">
					{player.attendancePercent === null
						? t("admin.certification.evaluation.noAttendance")
						: t("admin.certification.evaluation.attendance", {
								percent: player.attendancePercent,
							})}
				</p>
			</div>
			<div className="flex flex-wrap gap-x-6 gap-y-3">
				{traits.map((trait) => (
					<div key={trait}>
						<p className="text-label mb-1 text-on-surface-variant" aria-hidden="true">
							{traitLabel(trait)}
						</p>
						<RatingChoice
							label={t("admin.certification.evaluation.of", {
								trait: traitLabel(trait),
								name: player.name,
							})}
							options={SCALE}
							value={value[trait]?.toString() ?? null}
							disabled={disabled}
							onChange={(next) =>
								onChange({ ...value, [trait]: next === null ? null : Number(next) })
							}
						/>
					</div>
				))}
			</div>
			<TextAreaField
				label={t("admin.certification.evaluation.comment")}
				value={value.comment ?? ""}
				rows={2}
				maxLength={MAX_COMMENT}
				disabled={disabled}
				onChange={(comment) => onChange({ ...value, comment: comment || null })}
			/>
		</li>
	);
}
