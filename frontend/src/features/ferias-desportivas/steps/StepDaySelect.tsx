import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { NavButtons } from "@/components/form";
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
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">
				{t("ferias.stepEdition.title")}
			</h2>
			<p className="text-sm text-text-light">{t("ferias.stepEdition.subtitle")}</p>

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
						className={`w-full rounded-lg border-2 p-4 text-left transition cursor-pointer ${
							selectedEditionId === edition.id
								? "border-primary bg-primary/5"
								: "border-border bg-white hover:border-primary/50"
						}`}
					>
						<div className="font-heading text-base font-semibold text-gray-800">{edition.name}</div>
						<div className="mt-1 text-xs text-text-light">
							{edition.startDate} — {edition.endDate}
						</div>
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
		</div>
	);
}
