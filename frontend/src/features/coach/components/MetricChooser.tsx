import type { Metric } from "@/api/coachPhysical";
import { Button } from "@/components/ui/Button";
import { t } from "@/i18n";

interface MetricChooserProps {
	readonly metrics: readonly Metric[];
	readonly selectedIds: readonly string[];
	readonly onToggle: (metricId: string) => void;
	readonly onAdd: () => void;
}

/** Picks which of the club's tests this session records, and offers to add a new one. */
export function MetricChooser({ metrics, selectedIds, onToggle, onAdd }: MetricChooserProps) {
	return (
		<fieldset className="space-y-2">
			<legend className="text-label text-on-surface-variant">
				{t("coach.physical.assessment.metrics")}
			</legend>
			<div className="flex flex-wrap items-center gap-2">
				{metrics.map((m) => {
					const on = selectedIds.includes(m.id);
					return (
						<label key={m.id} className="relative">
							<input
								type="checkbox"
								checked={on}
								onChange={() => onToggle(m.id)}
								className="peer sr-only"
							/>
							<span
								className={`flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm transition peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary ${on ? "border-primary bg-primary/10 font-medium text-primary" : "border-border bg-surface text-on-surface hover:bg-surface-dim"}`}
							>
								{m.name}
							</span>
						</label>
					);
				})}
				<Button type="button" variant="ghost" size="sm" onClick={onAdd}>
					{t("coach.physical.assessment.addMetric")}
				</Button>
			</div>
		</fieldset>
	);
}
