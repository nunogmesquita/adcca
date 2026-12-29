import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { FormStep, NavButtons } from "@/components/form";
import { t } from "@/i18n";
import { formatDate, tomorrowIso } from "@/utils/dateUtils";
import { FeriasDayPicker } from "../components/FeriasDayPicker";

interface StepDaySelectProps {
	edition: FeriasDesportivasEdition;
	isAdccaAthlete: boolean;
	selectedDays: string[];
	onChange: (selectedDays: string[]) => void;
	onBack: () => void;
	onNext: () => void;
}

/** The days of the edition chosen on the first step. */
export function StepDaySelect({
	edition,
	isAdccaAthlete,
	selectedDays,
	onChange,
	onBack,
	onNext,
}: Readonly<StepDaySelectProps>) {
	return (
		<FormStep title={t("ferias.stepEdition.title")} subtitle={t("ferias.stepEdition.subtitle")}>
			<div className="border-2 border-primary bg-primary/5 p-4">
				<div className="font-heading text-base font-semibold text-on-surface">{edition.name}</div>
				<div className="mt-1 text-xs text-text-muted">
					{formatDate(edition.startDate)} — {formatDate(edition.endDate)}
				</div>
				{edition.observations && (
					<p className="text-prose mt-2 whitespace-pre-line text-xs text-on-surface-variant">
						{edition.observations}
					</p>
				)}
			</div>

			<FeriasDayPicker
				edition={edition}
				isAdccaAthlete={isAdccaAthlete}
				selectedDays={selectedDays}
				setSelectedDays={onChange}
				bookableFrom={tomorrowIso()}
			/>

			<NavButtons onBack={onBack} onNext={onNext} canProceed={selectedDays.length > 0} />
		</FormStep>
	);
}
