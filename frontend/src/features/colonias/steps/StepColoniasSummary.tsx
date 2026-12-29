import type { ColoniasEdition } from "@/api/colonias";
import { FormStep, NavButtons, SummaryRow, TextAreaField } from "@/components/form";
import { Alert } from "@/components/ui";
import { guardianText } from "@/features/shared/campAnswers";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { formatSchoolYear } from "@/utils/schoolYear";
import type { ColoniasAnswers } from "../coloniasAnswers";

interface StepColoniasSummaryProps {
	answers: ColoniasAnswers;
	onChange: (change: Partial<ColoniasAnswers>) => void;
	edition: ColoniasEdition;
	submitting: boolean;
	error: string | null;
	onBack: () => void;
	onSubmit: () => void;
}

export function StepColoniasSummary({
	answers,
	onChange,
	edition,
	submitting,
	error,
	onBack,
	onSubmit,
}: Readonly<StepColoniasSummaryProps>) {
	return (
		<FormStep title={t("shared.summary.title")}>
			<div className="space-y-3 border border-outline bg-surface p-4">
				<SummaryRow label={t("shared.summary.child")} value={answers.childName} />
				<SummaryRow
					label={t("shared.summary.birthDate")}
					value={formatDate(answers.childBirthDate)}
				/>
				{answers.schoolYear && (
					<SummaryRow
						label={t("colonias.schoolYear")}
						value={formatSchoolYear(answers.schoolYear)}
					/>
				)}
				<SummaryRow label={t("shared.summary.guardian")} value={guardianText(answers)} />
				<SummaryRow label={t("shared.summary.edition")} value={edition.name} />
				<SummaryRow
					label={t("colonias.stepSummary.dates")}
					value={`${formatDate(edition.startDate)} — ${formatDate(edition.endDate)}`}
				/>
				<div className="border-t border-outline pt-3 flex justify-between text-base font-semibold">
					<span>{t("colonias.stepSummary.total")}</span>
					<span>{money(edition.price)}</span>
				</div>
			</div>

			<TextAreaField
				label={t("shared.summary.observations")}
				value={answers.observations}
				onChange={(observations) => onChange({ observations })}
				maxLength={2000}
			/>

			{error && <Alert>{error}</Alert>}

			<NavButtons
				onBack={onBack}
				onNext={onSubmit}
				loading={submitting}
				loadingText={t("shared.summary.submitting")}
				canProceed
				nextLabel={t("shared.summary.submitButton")}
			/>
		</FormStep>
	);
}
