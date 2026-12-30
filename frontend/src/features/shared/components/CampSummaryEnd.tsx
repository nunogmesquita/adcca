import { NavButtons, TextAreaField } from "@/components/form";
import { Alert } from "@/components/ui";
import { t } from "@/i18n";

interface CampSummaryEndProps {
	readonly observations: string;
	readonly onObservations: (observations: string) => void;
	/** Whether everything the summary asks for is there. */
	readonly ready?: boolean;
	readonly submitting: boolean;
	readonly error: string | null;
	readonly onBack: () => void;
	readonly onSubmit: () => void;
}

/** The end of a camp sign-up: notes for the club, what went wrong, and the button that sends it. */
export function CampSummaryEnd({
	observations,
	onObservations,
	ready = true,
	submitting,
	error,
	onBack,
	onSubmit,
}: CampSummaryEndProps) {
	return (
		<>
			<TextAreaField
				label={t("shared.summary.observations")}
				value={observations}
				onChange={onObservations}
				maxLength={2000}
			/>
			{error && <Alert>{error}</Alert>}
			<NavButtons
				onBack={onBack}
				onNext={onSubmit}
				loading={submitting}
				loadingText={t("shared.summary.submitting")}
				canProceed={ready}
				nextLabel={t("shared.summary.submitButton")}
			/>
		</>
	);
}
