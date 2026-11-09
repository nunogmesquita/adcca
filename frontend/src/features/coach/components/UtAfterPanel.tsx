import { Link } from "react-router";
import type { UtPrevention, UtReview } from "@/api/coachPlans";
import { Field } from "@/components/form/Field";
import { SelectField } from "@/components/form/SelectField";
import { t } from "@/i18n";

const REVIEW = ["enjoyed", "improved", "playerObjectives", "sessionObjectives"] as const;
const SCORES = ["1", "2", "3", "4", "5"].map((value) => ({ value, label: value }));

interface UtAfterPanelProps {
	readonly eventId: string;
	readonly actualMinutes: string;
	readonly prevention: UtPrevention;
	readonly review: UtReview;
	/** Futsal logs the FIFA 11+ level and Nordic and Copenhagen sets; other sports say what they did. */
	readonly futsalPrevention?: boolean;
	readonly onChange: (change: {
		actualMinutes?: string;
		prevention?: UtPrevention;
		review?: UtReview;
	}) => void;
}

const asCount = (value: string) => (value === "" ? null : Number(value));

/** After the session: how long it really was, the attendance, and the optional log and review. */
export function UtAfterPanel({
	eventId,
	actualMinutes,
	prevention,
	review,
	onChange,
	futsalPrevention = true,
}: UtAfterPanelProps) {
	return (
		<section className="space-y-3 border border-border bg-surface p-3.5">
			<h2 className="text-base font-semibold text-on-surface">{t("coach.plan.after")}</h2>
			<Link
				to={`../presencas/${eventId}`}
				className="inline-flex min-h-11 items-center bg-primary px-4 text-sm font-semibold text-white"
			>
				{t("coach.plan.attendanceRpe")}
			</Link>
			<Field
				label={t("coach.plan.actualMinutes")}
				type="number"
				min="1"
				max="300"
				value={actualMinutes}
				onChange={(value) => onChange({ actualMinutes: value })}
			/>
			<details>
				<summary className="min-h-8 cursor-pointer text-sm font-medium text-on-surface">
					{t("coach.plan.prevention")}
				</summary>
				<div className="mt-2 space-y-3">
					<Field
						label={t(futsalPrevention ? "coach.plan.preventionLevel" : "coach.plan.preventionDone")}
						value={prevention.level ?? ""}
						maxLength={60}
						placeholder={futsalPrevention ? "11+, nível 2" : t("coach.plan.preventionDoneHint")}
						onChange={(level) => onChange({ prevention: { ...prevention, level: level || null } })}
					/>
					{futsalPrevention && (
						<div className="grid grid-cols-2 gap-3">
							<Field
								label={t("coach.plan.nordicSets")}
								type="number"
								min="0"
								max="20"
								value={prevention.nordicSets?.toString() ?? ""}
								onChange={(value) =>
									onChange({ prevention: { ...prevention, nordicSets: asCount(value) } })
								}
							/>
							<Field
								label={t("coach.plan.copenhagenSets")}
								type="number"
								min="0"
								max="20"
								value={prevention.copenhagenSets?.toString() ?? ""}
								onChange={(value) =>
									onChange({ prevention: { ...prevention, copenhagenSets: asCount(value) } })
								}
							/>
						</div>
					)}
				</div>
			</details>
			<details>
				<summary className="min-h-8 cursor-pointer text-sm font-medium text-on-surface">
					{t("coach.plan.review")}
				</summary>
				<div className="mt-2 space-y-3">
					{REVIEW.map((question) => (
						<SelectField
							key={question}
							label={t(`coach.plan.reviewQuestion.${question}`)}
							value={review[question]?.toString() ?? ""}
							nullable
							nullLabel="—"
							options={SCORES}
							onChange={(value) => onChange({ review: { ...review, [question]: asCount(value) } })}
						/>
					))}
				</div>
			</details>
		</section>
	);
}
