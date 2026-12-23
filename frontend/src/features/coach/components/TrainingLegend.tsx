import { t } from "@/i18n";
import { STATE_CLASSES } from "../attendance/trainingStyle";

/** What the colours of the month and the year mean. */
export function TrainingLegend() {
	return (
		<ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-on-surface-variant">
			{(["done", "todo", "next"] as const).map((state) => (
				<li key={state} className="flex items-center gap-1.5">
					<span aria-hidden="true" className={`h-3.5 w-3.5 ${STATE_CLASSES[state]}`} />
					{t(`coach.trainings.state.${state}`)}
				</li>
			))}
		</ul>
	);
}
