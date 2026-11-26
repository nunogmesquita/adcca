import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { FormStep, NavButtons } from "@/components/form";
import { EmptyState } from "@/components/ui";
import { t } from "@/i18n";
import { spotsLeft } from "@/utils/capacity";
import { FeriasDayPicker } from "../components/FeriasDayPicker";

interface StepDaySelectProps {
	editions: FeriasDesportivasEdition[];
	isAdccaAthlete: boolean;
	selectedEditionId: string | null;
	setSelectedEditionId: (v: string) => void;
	selectedDays: string[];
	setSelectedDays: (v: string[]) => void;
	onBack: () => void;
	onNext: () => void;
}

export function StepDaySelect({
	editions,
	isAdccaAthlete,
	selectedEditionId,
	setSelectedEditionId,
	selectedDays,
	setSelectedDays,
	onBack,
	onNext,
}: Readonly<StepDaySelectProps>) {
	const selectedEdition = editions.find((e) => e.id === selectedEditionId);

	function handleEditionSelect(editionId: string) {
		setSelectedEditionId(editionId);
		setSelectedDays([]);
	}

	const canProceed = selectedEditionId !== null && selectedDays.length > 0;

	return (
		<FormStep title={t("ferias.stepEdition.title")} subtitle={t("ferias.stepEdition.subtitle")}>
			{editions.length === 0 && (
				<EmptyState variant="card" message={t("ferias.stepEdition.closed")} />
			)}

			{/* Edition selection cards */}
			<div className="space-y-3">
				{editions.map((edition) => (
					<button
						key={edition.id}
						type="button"
						onClick={() => handleEditionSelect(edition.id)}
						className={`w-full border-2 p-4 text-start transition cursor-pointer ${
							selectedEditionId === edition.id
								? "border-primary bg-primary/5"
								: "border-outline bg-surface hover:border-primary/50"
						}`}
					>
						<div className="font-heading text-base font-semibold text-on-surface">
							{edition.name}
						</div>
						<div className="mt-1 text-xs text-text-muted">
							{edition.startDate} — {edition.endDate}
						</div>
						{edition.observations && (
							<p className="text-prose mt-2 whitespace-pre-line text-xs text-on-surface-variant">
								{edition.observations}
							</p>
						)}
						{edition.maxCapacity != null && (
							<div className="mt-1 text-xs text-secondary-ink">
								{t("ferias.stepEdition.spotsRemaining", {
									count: spotsLeft(edition.maxCapacity, edition.enrollmentCount) ?? 0,
								})}
							</div>
						)}
					</button>
				))}
			</div>

			{selectedEdition && (
				<FeriasDayPicker
					edition={selectedEdition}
					isAdccaAthlete={isAdccaAthlete}
					selectedDays={selectedDays}
					setSelectedDays={setSelectedDays}
				/>
			)}

			<NavButtons
				onBack={onBack}
				onNext={onNext}
				canProceed={canProceed}
				hideNext={editions.length === 0}
			/>
		</FormStep>
	);
}
