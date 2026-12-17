import { Button, Icon } from "@/components/ui";
import { t } from "@/i18n";

interface PeriodStepperProps {
	/** The period shown, such as "novembro de 2026". */
	readonly title: string;
	readonly previousLabel: string;
	readonly nextLabel: string;
	readonly onPrevious: () => void;
	readonly onNext: () => void;
	/** Back to the period of today; left out while today's period is the one shown. */
	readonly onToday?: () => void;
}

function Step({
	icon,
	label,
	onClick,
}: Readonly<{ icon: string; label: string; onClick: () => void }>) {
	return (
		<button
			type="button"
			onClick={onClick}
			aria-label={label}
			title={label}
			className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border text-on-surface transition hover:bg-surface-dim"
		>
			<Icon name={icon} size={22} />
		</button>
	);
}

/** Previous and next arrows around the period's name, with a way back to today. */
export function PeriodStepper({
	title,
	previousLabel,
	nextLabel,
	onPrevious,
	onNext,
	onToday,
}: Readonly<PeriodStepperProps>) {
	return (
		<div className="flex items-center gap-2">
			<Step icon="chevron_left" label={previousLabel} onClick={onPrevious} />
			<Step icon="chevron_right" label={nextLabel} onClick={onNext} />
			<h2 className="min-w-0 flex-1 text-base font-semibold leading-tight text-on-surface first-letter:uppercase">
				{title}
			</h2>
			{onToday && (
				<Button variant="outline" onClick={onToday}>
					{t("coach.calendar.today")}
				</Button>
			)}
		</div>
	);
}
