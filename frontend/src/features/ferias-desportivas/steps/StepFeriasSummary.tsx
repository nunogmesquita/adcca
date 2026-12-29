import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import {
	ConsentCheckbox,
	FieldGroup,
	FormStep,
	NavButtons,
	SummaryRow,
	TextAreaField,
} from "@/components/form";
import { Alert } from "@/components/ui";
import { guardianText } from "@/features/shared/campAnswers";
import { t } from "@/i18n";
import { formatDate, formatDayShort } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { FeriasPriceLines } from "../components/FeriasPriceLines";
import { FeriasSiblingsEditor } from "../components/FeriasSiblingsEditor";
import { type FeriasAnswers, firstChild, isEducatorChild } from "../feriasAnswers";
import { feriasPricing } from "../feriasPricing";
import { bestDiscount, repeatedSiblings, siblingPricing, siblingReady } from "../siblingDrafts";

interface StepFeriasSummaryProps {
	answers: FeriasAnswers;
	onChange: (change: Partial<FeriasAnswers>) => void;
	edition: FeriasDesportivasEdition;
	submitting: boolean;
	error: string | null;
	onBack: () => void;
	onSubmit: () => void;
}

export function StepFeriasSummary({
	answers,
	onChange,
	edition,
	submitting,
	error,
	onBack,
	onSubmit,
}: Readonly<StepFeriasSummaryProps>) {
	const { selectedDays, siblings, healthFit, healthNoContraindication } = answers;
	const child = firstChild(answers);
	const repeated = repeatedSiblings(child, siblings);
	const educator = isEducatorChild(answers);
	// Siblings on the form count as siblings: the first child gets the sibling discount too.
	const discount = bestDiscount(edition, answers.siblingDiscount || siblings.length > 0, educator);
	const pricing = feriasPricing(edition, selectedDays, answers.isAdccaAthlete, discount);

	return (
		<FormStep title={t("shared.summary.title")}>
			<div className="space-y-3 border border-outline bg-surface p-4">
				<SummaryRow label={t("shared.summary.child")} value={child.childName} />
				<SummaryRow
					label={t("shared.summary.birthDate")}
					value={formatDate(child.childBirthDate)}
				/>
				{child.childNif && (
					<SummaryRow label={t("ferias.stepSummary.nif")} value={child.childNif} />
				)}
				<SummaryRow
					label={t("ferias.stepSummary.adccaAthlete")}
					value={answers.isAdccaAthlete ? t("common.yes") : t("common.no")}
				/>
				<SummaryRow label={t("shared.summary.guardian")} value={guardianText(answers)} />
				<SummaryRow label={t("shared.summary.edition")} value={edition.name} />

				<div className="border-t border-outline pt-3">
					<p className="text-xs font-semibold text-on-surface-variant uppercase mb-2">
						{t("ferias.stepSummary.selectedDays")} ({selectedDays.length})
					</p>
					<div className="flex flex-wrap gap-1.5 mb-3">
						{selectedDays.map((day) => (
							<span
								key={day}
								className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary"
							>
								{formatDayShort(day)}
							</span>
						))}
					</div>
					<FeriasPriceLines pricing={pricing} />
				</div>

				{pricing.discount > 0 && (
					<div className="flex justify-between text-sm">
						<span>
							{educator && discount === edition.educatorDiscountPercent
								? t("ferias.stepSummary.educatorDiscountLine", { percent: String(discount) })
								: t("ferias.stepSummary.siblingDiscountLine", { percent: String(discount) })}
						</span>
						<span>−{money(pricing.discount)}</span>
					</div>
				)}

				<div className="border-t border-outline pt-3 flex justify-between text-base font-semibold">
					<span>{t("ferias.stepSummary.totalLabel")}</span>
					<span>{money(pricing.total)}</span>
				</div>
			</div>

			<FeriasSiblingsEditor
				edition={edition}
				siblings={siblings}
				setSiblings={(changed) => onChange({ siblings: changed })}
				defaultDays={selectedDays}
				repeated={repeated}
			/>

			{siblings.length > 0 && (
				<div className="flex justify-between border-t border-outline pt-3 text-base font-semibold">
					<span>{t("ferias.siblings.familyTotal")}</span>
					<span>
						{money(
							pricing.total +
								siblings.reduce((sum, s) => sum + siblingPricing(edition, s).total, 0),
						)}
					</span>
				</div>
			)}

			{edition.siblingDiscountPercent != null && siblings.length === 0 && (
				<ConsentCheckbox
					checked={answers.siblingDiscount}
					onChange={(siblingDiscount) => onChange({ siblingDiscount })}
				>
					{t("ferias.stepSummary.siblingDiscount", {
						percent: String(edition.siblingDiscountPercent),
					})}
				</ConsentCheckbox>
			)}

			<FieldGroup legend={t("ferias.stepSummary.declarations")}>
				{siblings.length > 0 && (
					<p className="text-xs text-text-muted">{t("ferias.siblings.declarationsAll")}</p>
				)}
				<ConsentCheckbox checked={healthFit} onChange={(fit) => onChange({ healthFit: fit })}>
					{t("ferias.stepSummary.healthFit")}
				</ConsentCheckbox>
				<ConsentCheckbox
					checked={healthNoContraindication}
					onChange={(none) => onChange({ healthNoContraindication: none })}
				>
					{t("ferias.stepSummary.healthNoContraindication")}
				</ConsentCheckbox>
			</FieldGroup>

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
				canProceed={
					healthFit &&
					healthNoContraindication &&
					siblings.every((s) => siblingReady(s, edition)) &&
					repeated.size === 0
				}
				nextLabel={t("shared.summary.submitButton")}
			/>
		</FormStep>
	);
}
