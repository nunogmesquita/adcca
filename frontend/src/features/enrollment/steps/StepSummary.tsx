import {
	ConsentCheckbox,
	FieldErrorList,
	FieldGroup,
	FormField,
	FormStep,
	NavButtons,
	ReviewPanel,
	type ReviewSection,
} from "@/components/form";
import { t } from "@/i18n";
import type { NavigableStep } from "../enrollment.navigation";
import { toFieldErrorItems } from "../enrollmentFieldErrors";

interface StepSummaryProps {
	consentCancel: boolean;
	setConsentCancel: (v: boolean) => void;
	consentData: boolean;
	setConsentData: (v: boolean) => void;
	consentImage: boolean;
	consentPhysical: boolean;
	consentParentHeights: boolean;
	/** Only futsal and volleyball players are asked to authorise recording their physical data. */
	showPhysicalConsent: boolean;
	setConsentImage: (v: boolean) => void;
	setConsentPhysical: (v: boolean) => void;
	setConsentParentHeights: (v: boolean) => void;
	observations: string;
	setObservations: (v: string) => void;
	submitting: boolean;
	submitError: string | null;
	/** What the server rejected, by field path; listed under the error with a way to fix each. */
	fieldErrors?: Record<string, string> | null;
	onFixStep?: (step: NavigableStep) => void;
	onSubmit: () => void;
	onBack: () => void;
	/** The answers to check before submitting, each with a way back to its step. */
	review?: ReviewSection[];
}

export function StepSummary({
	consentCancel,
	setConsentCancel,
	consentData,
	setConsentData,
	consentImage,
	consentPhysical,
	consentParentHeights,
	showPhysicalConsent,
	setConsentImage,
	setConsentPhysical,
	setConsentParentHeights,
	observations,
	setObservations,
	submitting,
	submitError,
	fieldErrors,
	onFixStep,
	onSubmit,
	onBack,
	review,
}: Readonly<StepSummaryProps>) {
	const allConsented = consentCancel && consentData;

	return (
		<FormStep
			title={t("enrollment.stepSummary.title")}
			subtitle={t("enrollment.stepSummary.subtitle")}
		>
			{review && review.length > 0 && (
				<ReviewPanel sections={review} editLabel={t("components.formField.edit")} />
			)}

			<FieldGroup legend={t("enrollment.stepSummary.declarations")}>
				<ConsentCheckbox checked={consentCancel} onChange={setConsentCancel}>
					{t("enrollment.stepSummary.consentCancel")}
				</ConsentCheckbox>
				<ConsentCheckbox checked={consentData} onChange={setConsentData}>
					{t("enrollment.stepSummary.consentData")}
				</ConsentCheckbox>
				<ConsentCheckbox checked={consentImage} onChange={setConsentImage} optional>
					{t("enrollment.stepSummary.consentImage")}
				</ConsentCheckbox>
				{showPhysicalConsent && (
					<ConsentCheckbox checked={consentPhysical} onChange={setConsentPhysical} optional>
						{t("enrollment.stepSummary.consentPhysical")}
					</ConsentCheckbox>
				)}
				{showPhysicalConsent && (
					<ConsentCheckbox
						checked={consentParentHeights}
						onChange={setConsentParentHeights}
						optional
					>
						{t("enrollment.stepSummary.consentParentHeights")}
					</ConsentCheckbox>
				)}
			</FieldGroup>

			<FormField
				label={t("enrollment.stepSummary.observations")}
				optional
				hint={t("enrollment.stepSummary.observationsHint")}
			>
				{(control) => (
					<textarea
						{...control}
						value={observations}
						onChange={(e) => setObservations(e.target.value)}
						rows={3}
						className="form-input resize-y"
					/>
				)}
			</FormField>

			{submitError && (
				<div
					role="alert"
					className="text-body-sm border-l-4 border-status-danger-text bg-status-danger-bg p-4 text-status-danger-text"
				>
					{submitError}
					{fieldErrors && (
						<FieldErrorList items={toFieldErrorItems(fieldErrors, (step) => onFixStep?.(step))} />
					)}
				</div>
			)}

			<NavButtons
				onBack={onBack}
				onNext={onSubmit}
				canProceed={allConsented}
				nextLabel={t("enrollment.stepSummary.submitBtn")}
				loading={submitting}
				loadingText={t("enrollment.stepSummary.submitting")}
			/>
		</FormStep>
	);
}
