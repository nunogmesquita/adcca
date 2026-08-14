import type { FeriasDesportivasEdition, TierSelection } from "@/api/feriasDesportivas";
import { Button } from "@/components/ui";
import { t } from "@/i18n";

interface StepFeriasSummaryProps {
	childName: string;
	childBirthDate: string;
	isAdccaAthlete: boolean;
	parentName: string;
	parentEmail: string;
	edition: FeriasDesportivasEdition | null;
	tierSelections: TierSelection[];
	observations: string;
	setObservations: (v: string) => void;
	submitting: boolean;
	submitError: string | null;
	onBack: () => void;
	onSubmit: () => void;
}

export function StepFeriasSummary({
	childName,
	childBirthDate,
	isAdccaAthlete,
	parentName,
	parentEmail,
	edition,
	tierSelections,
	observations,
	setObservations,
	submitting,
	submitError,
	onBack,
	onSubmit,
}: Readonly<StepFeriasSummaryProps>) {
	const selectedTiers = tierSelections.filter((ts) => ts.quantity > 0);
	const totalPrice = edition
		? selectedTiers.reduce((sum, ts) => {
				const tier = edition.tiers.find((tier) => tier.id === ts.tierId);
				if (!tier) return sum;
				const price = isAdccaAthlete ? tier.priceAthlete : tier.priceNonAthlete;
				return sum + price * ts.quantity;
			}, 0)
		: 0;

	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">
				{t("ferias.stepSummary.title")}
			</h2>

			<div className="space-y-3 rounded-lg border border-border bg-white p-4">
				<SummaryRow label={t("ferias.stepSummary.child")} value={childName} />
				<SummaryRow label={t("ferias.stepSummary.birthDate")} value={childBirthDate} />
				<SummaryRow
					label={t("ferias.stepSummary.adccaAthlete")}
					value={isAdccaAthlete ? t("common.yes") : t("common.no")}
				/>
				<SummaryRow
					label={t("ferias.stepSummary.guardian")}
					value={parentName ? `${parentName} (${parentEmail})` : "-"}
				/>
				<SummaryRow label={t("ferias.stepSummary.edition")} value={edition?.name ?? ""} />

				<div className="border-t border-border pt-3">
					<p className="text-xs font-semibold text-gray-700 uppercase mb-2">
						{t("ferias.stepSummary.selectedPeriods")}
					</p>
					{selectedTiers.map((ts) => {
						const tier = edition?.tiers.find((t) => t.id === ts.tierId);
						return (
							<div key={ts.tierId} className="flex justify-between text-sm">
								<span>
									{tier?.label} × {ts.quantity}
								</span>
								<span>
									{(
										(isAdccaAthlete ? (tier?.priceAthlete ?? 0) : (tier?.priceNonAthlete ?? 0)) *
										ts.quantity
									).toFixed(2)}{" "}
									EUR
								</span>
							</div>
						);
					})}
				</div>

				<div className="border-t border-border pt-3 flex justify-between text-base font-semibold">
					<span>{t("ferias.stepSummary.totalLabel")}</span>
					<span>{totalPrice.toFixed(2)} EUR</span>
				</div>
			</div>

			<div>
				<label className="text-xs font-medium text-text-light block mb-1">
					<span>
						{t("common.observations")} ({t("common.optional")})
					</span>
					<textarea
						value={observations}
						onChange={(e) => setObservations(e.target.value)}
						rows={3}
						className="mt-1 w-full rounded border border-border bg-white px-3 py-2 text-sm font-normal text-gray-800 focus:border-primary focus:outline-none"
					/>
				</label>
			</div>

			{submitError && <p className="text-sm text-red-600">{submitError}</p>}

			<div className="flex items-center justify-between pt-4">
				<Button variant="ghost" onClick={onBack}>
					{t("common.back")}
				</Button>
				<Button
					onClick={onSubmit}
					loading={submitting}
					loadingText={t("ferias.stepSummary.submitting")}
				>
					{t("ferias.stepSummary.submitButton")}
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
