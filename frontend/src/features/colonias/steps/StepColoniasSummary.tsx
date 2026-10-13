import type { ColoniasEdition } from "@/api/colonias";
import { Button } from "@/components/ui";
import { t } from "@/i18n";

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
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">
				{t("colonias.stepSummary.title")}
			</h2>

			<div className="space-y-3 rounded-lg border border-border bg-white p-4">
				<SummaryRow label={t("colonias.stepSummary.child")} value={childName} />
				<SummaryRow label={t("colonias.stepSummary.birthDate")} value={childBirthDate} />
				{schoolYear && (
					<SummaryRow label={t("colonias.stepSummary.schoolYear")} value={schoolYear} />
				)}
				<SummaryRow
					label={t("colonias.stepSummary.guardian")}
					value={`${parentName} (${parentEmail})`}
				/>
				<SummaryRow label={t("colonias.stepSummary.edition")} value={edition?.name ?? ""} />
				<SummaryRow
					label={t("colonias.stepSummary.dates")}
					value={edition ? `${edition.startDate} — ${edition.endDate}` : ""}
				/>
				<div className="border-t border-border pt-3 flex justify-between text-base font-semibold">
					<span>{t("colonias.stepSummary.total")}</span>
					<span>{t("common.currency.eur", { amount: edition?.price.toFixed(2) ?? "0.00" })}</span>
				</div>
			</div>

			<div>
				<label className="text-xs font-medium text-text-light block mb-1">
					<span>{t("colonias.stepSummary.observationsLabel")}</span>
					<textarea
						value={observations}
						onChange={(e) => setObservations(e.target.value)}
						rows={3}
						className="mt-1 w-full rounded border border-border bg-white px-3 py-2 text-sm font-normal text-gray-800 focus:border-primary focus:outline-none"
					/>
				</label>
			</div>

			{submitError && <p className="text-sm text-primary">{submitError}</p>}

			<div className="flex items-center justify-between pt-4">
				<Button variant="ghost" onClick={onBack}>
					{t("common.back")}
				</Button>
				<Button
					onClick={onSubmit}
					loading={submitting}
					loadingText={t("colonias.stepSummary.submitting")}
				>
					{t("colonias.stepSummary.submitButton")}
				</Button>
			</div>
		</div>
	);
}

function SummaryRow({ label, value }: Readonly<{ label: string; value: string }>) {
	return (
		<div className="flex justify-between text-sm">
			<span className="text-text-light">{label}</span>
			<span className="text-gray-800 font-medium">{value}</span>
		</div>
	);
}
