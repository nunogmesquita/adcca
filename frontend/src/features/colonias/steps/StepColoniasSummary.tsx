import type { ColoniasEdition } from "@/api/colonias";
import { FormStep, NavButtons } from "@/components/form";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { formatSchoolYear } from "@/utils/schoolYear";

interface StepColoniasSummaryProps {
	childName: string;
	childBirthDate: string;
	schoolYear: string;
	parentName: string;
	parentEmail: string;
	edition: ColoniasEdition | null;
	observations: string;
	setObservations: (v: string) => void;
	submitting: boolean;
	submitError: string | null;
	onBack: () => void;
	onSubmit: () => void;
}

export function StepColoniasSummary({
	childName,
	childBirthDate,
	schoolYear,
	parentName,
	parentEmail,
	edition,
	observations,
	setObservations,
	submitting,
	submitError,
	onBack,
	onSubmit,
}: Readonly<StepColoniasSummaryProps>) {
	return (
		<FormStep title={t("colonias.stepSummary.title")}>
			<div className="space-y-3 border border-outline bg-surface p-4">
				<SummaryRow label={t("colonias.stepSummary.child")} value={childName} />
				<SummaryRow
					label={t("colonias.stepSummary.birthDate")}
					value={formatDate(childBirthDate)}
				/>
				{schoolYear && (
					<SummaryRow
						label={t("colonias.stepSummary.schoolYear")}
						value={formatSchoolYear(schoolYear)}
					/>
				)}
				<SummaryRow
					label={t("colonias.stepSummary.guardian")}
					value={parentName ? `${parentName} (${parentEmail})` : "-"}
				/>
				<SummaryRow label={t("colonias.stepSummary.edition")} value={edition?.name ?? ""} />
				<SummaryRow
					label={t("colonias.stepSummary.dates")}
					value={edition ? `${formatDate(edition.startDate)} — ${formatDate(edition.endDate)}` : ""}
				/>
				<div className="border-t border-outline pt-3 flex justify-between text-base font-semibold">
					<span>{t("colonias.stepSummary.total")}</span>
					<span>{money(edition?.price ?? 0)}</span>
				</div>
			</div>

			<div>
				<label className="text-xs font-medium text-text-muted block mb-1">
					<span>{t("colonias.stepSummary.observationsLabel")}</span>
					<textarea
						maxLength={2000}
						value={observations}
						onChange={(e) => setObservations(e.target.value)}
						rows={3}
						className="form-input mt-1 resize-y font-normal"
					/>
				</label>
			</div>

			{submitError && (
				<p role="alert" className="text-body-sm text-status-danger-text">
					{submitError}
				</p>
			)}

			<NavButtons
				onBack={onBack}
				onNext={onSubmit}
				loading={submitting}
				loadingText={t("colonias.stepSummary.submitting")}
				canProceed
				nextLabel={t("colonias.stepSummary.submitButton")}
			/>
		</FormStep>
	);
}

function SummaryRow({ label, value }: Readonly<{ label: string; value: string }>) {
	return (
		<div className="flex justify-between text-sm">
			<span className="text-text-muted">{label}</span>
			<span className="text-on-surface font-medium">{value}</span>
		</div>
	);
}
