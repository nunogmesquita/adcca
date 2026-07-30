import type { ColoniaEdition } from "@/api/colonias";
import { Button } from "@/components/ui";
import { coloniasTexts as t } from "../colonias.texts";

interface StepColoniaSummaryProps {
	childName: string;
	childBirthDate: string;
	schoolYear: string;
	parentName: string;
	parentEmail: string;
	edition: ColoniaEdition | null;
	observations: string;
	setObservations: (v: string) => void;
	submitting: boolean;
	submitError: string | null;
	onBack: () => void;
	onSubmit: () => void;
}

export function StepColoniaSummary({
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
}: Readonly<StepColoniaSummaryProps>) {
	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">{t.stepSummary.title}</h2>

			<div className="space-y-3 rounded-lg border border-border p-4">
				<SummaryRow label="Criança" value={childName} />
				<SummaryRow label="Data de nascimento" value={childBirthDate} />
				{schoolYear && <SummaryRow label="Ano escolar" value={schoolYear} />}
				<SummaryRow label="Encarregado" value={`${parentName} (${parentEmail})`} />
				<SummaryRow label="Colónia" value={edition?.name ?? ""} />
				<SummaryRow
					label="Datas"
					value={edition ? `${edition.startDate} — ${edition.endDate}` : ""}
				/>
				<div className="border-t border-border pt-3 flex justify-between text-base font-semibold">
					<span>Total</span>
					<span>{edition?.price.toFixed(2) ?? "0.00"} EUR</span>
				</div>
			</div>

			<div>
				<label className="text-xs font-medium text-text-light block mb-1">
					<span>Observações (opcional)</span>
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
				<button
					type="button"
					onClick={onBack}
					className="text-sm font-medium text-text-light hover:text-text cursor-pointer"
				>
					{t.navigation.back}
				</button>
				<Button onClick={onSubmit} loading={submitting} loadingText="A submeter...">
					{t.stepSummary.submitButton}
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
