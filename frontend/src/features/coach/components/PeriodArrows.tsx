import { Button, Icon } from "@/components/ui";
import { t } from "@/i18n";

interface PeriodArrowsProps {
	readonly previousLabel: string;
	readonly nextLabel: string;
	readonly onPrevious: () => void;
	readonly onNext: () => void;
	/** Back to the period of today; left out while today's period is the one shown. */
	readonly onToday?: () => void;
}

/** Previous and next arrows for a week or a month of the plan, with "Hoje" once away from today. */
export function PeriodArrows({
	previousLabel,
	nextLabel,
	onPrevious,
	onNext,
	onToday,
}: Readonly<PeriodArrowsProps>) {
	return (
		<div className="flex justify-end gap-2">
			{onToday && (
				<Button variant="outline" onClick={onToday}>
					{t("coach.calendar.today")}
				</Button>
			)}
			<Button variant="outline" aria-label={previousLabel} onClick={onPrevious}>
				<Icon name="chevron_left" size={24} />
			</Button>
			<Button variant="outline" aria-label={nextLabel} onClick={onNext}>
				<Icon name="chevron_right" size={24} />
			</Button>
		</div>
	);
}
