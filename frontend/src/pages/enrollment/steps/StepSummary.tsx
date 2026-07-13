import { Field } from "../components/Field";
import { enrollmentTexts as t } from "../enrollment.texts";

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
	submitted: boolean;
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
	submitted,
	onSubmit,
	onBack,
}: StepSummaryProps) {
	const allConsented = consentCancel && consentData;

	if (submitted) {
		return (
			<div className="space-y-5 text-center">
				<div className="text-5xl">✅</div>
				<h2 className="font-heading text-2xl font-semibold text-gray-800">
					Inscrição submetida com sucesso!
				</h2>
				<p className="text-sm text-text-light">
					A sua inscrição foi recebida e será analisada pela direção da ADCCA. Receberá um email de
					confirmação em breve.
				</p>
			</div>
		);
	}

	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">{t.stepSummary.title}</h2>
			<p className="text-sm text-text-light">{t.stepSummary.subtitle}</p>

			<div className="space-y-4 rounded-xl border border-border bg-bg-light p-5">
				<label className="flex items-start gap-3 cursor-pointer">
					<input
						type="checkbox"
						checked={consentCancel}
						onChange={(e) => setConsentCancel(e.target.checked)}
						className="mt-0.5 h-4 w-4 accent-primary"
					/>
					<span className="text-xs leading-relaxed text-text">
						{t.stepSummary.consentCancel} <span className="text-primary">{t.common.required}</span>
					</span>
				</label>
				<label className="flex items-start gap-3 cursor-pointer">
					<input
						type="checkbox"
						checked={consentData}
						onChange={(e) => setConsentData(e.target.checked)}
						className="mt-0.5 h-4 w-4 accent-primary"
					/>
					<span className="text-xs leading-relaxed text-text">
						{t.stepSummary.consentData} <span className="text-primary">{t.common.required}</span>
					</span>
				</label>
				<label className="flex items-start gap-3 cursor-pointer">
					<input
						type="checkbox"
						checked={consentImage}
						onChange={(e) => setConsentImage(e.target.checked)}
						className="mt-0.5 h-4 w-4 accent-primary"
					/>
					<span className="text-xs leading-relaxed text-text">{t.stepSummary.consentImage}</span>
				</label>
			</div>

			<Field label={t.stepSummary.observations}>
				<textarea
					value={observations}
					onChange={(e) => setObservations(e.target.value)}
					rows={3}
					placeholder={t.stepSummary.observationsPlaceholder}
					className="form-input resize-none"
				/>
			</Field>

			{submitError && (
				<div className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-700">
					{submitError}
				</div>
			)}

			<div className="flex items-center justify-between pt-4">
				<button
					type="button"
					onClick={onBack}
					disabled={submitting}
					className="text-sm font-medium text-text-light hover:text-text disabled:opacity-50"
				>
					{t.navigation.back}
				</button>
				<button
					type="button"
					disabled={!allConsented || submitting}
					onClick={onSubmit}
					className="rounded-lg bg-primary px-8 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-primary-dark hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
				>
					{submitting ? "A submeter..." : t.stepSummary.submitBtn}
				</button>
			</div>
		</div>
	);
}
