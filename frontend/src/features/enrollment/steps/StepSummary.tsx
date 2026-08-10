import { Button } from "@/components/ui";
import { t } from "@/i18n";
import { Field } from "../components/Field";

interface StepSummaryProps {
	consentCancel: boolean;
	setConsentCancel: (v: boolean) => void;
	consentData: boolean;
	setConsentData: (v: boolean) => void;
	consentImage: boolean;
	setConsentImage: (v: boolean) => void;
	observations: string;
	setObservations: (v: string) => void;
	submitting: boolean;
	submitError: string | null;
	onSubmit: () => void;
	onBack: () => void;
}

export function StepSummary({
	consentCancel,
	setConsentCancel,
	consentData,
	setConsentData,
	consentImage,
	setConsentImage,
	observations,
	setObservations,
	submitting,
	submitError,
	onSubmit,
	onBack,
}: Readonly<StepSummaryProps>) {
	const allConsented = consentCancel && consentData;

	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">
				{t("enrollment.stepSummary.title")}
			</h2>
			<p className="text-sm text-text-light">{t("enrollment.stepSummary.subtitle")}</p>

			<div className="space-y-4 rounded-xl border border-border bg-bg-light p-5">
				<label className="flex items-start gap-3 cursor-pointer">
					<input
						type="checkbox"
						checked={consentCancel}
						onChange={(e) => setConsentCancel(e.target.checked)}
						className="mt-0.5 checkbox-primary"
					/>
					<span className="text-sm leading-relaxed text-text text-justify">
						{t("enrollment.stepSummary.consentCancel")}{" "}
						<span className="text-primary">{t("common.required")}</span>
					</span>
				</label>
				<label className="flex items-start gap-3 cursor-pointer">
					<input
						type="checkbox"
						checked={consentData}
						onChange={(e) => setConsentData(e.target.checked)}
						className="mt-0.5 checkbox-primary"
					/>
					<span className="text-sm leading-relaxed text-text text-justify">
						{t("enrollment.stepSummary.consentData")}{" "}
						<span className="text-primary">{t("common.required")}</span>
					</span>
				</label>
				<label className="flex items-start gap-3 cursor-pointer">
					<input
						type="checkbox"
						checked={consentImage}
						onChange={(e) => setConsentImage(e.target.checked)}
						className="mt-0.5 checkbox-primary"
					/>
					<span className="text-sm leading-relaxed text-text text-justify">
						{t("enrollment.stepSummary.consentImage")}
					</span>
				</label>
			</div>

			<Field label={t("enrollment.stepSummary.observations")}>
				<textarea
					value={observations}
					onChange={(e) => setObservations(e.target.value)}
					rows={3}
					placeholder={t("enrollment.stepSummary.observationsPlaceholder")}
					className="form-input resize-none"
				/>
			</Field>

			{submitError && (
				<div className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-700">
					{submitError}
				</div>
			)}

			<div className="flex items-center justify-between pt-4">
				<Button variant="ghost" onClick={onBack} disabled={submitting}>
					{t("common.back")}
				</Button>
				<Button
					size="lg"
					disabled={!allConsented || submitting}
					onClick={onSubmit}
					loading={submitting}
					loadingText={t("enrollment.stepSummary.submitting")}
				>
					{t("enrollment.stepSummary.submitBtn")}
				</Button>
			</div>
		</div>
	);
}
