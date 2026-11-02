import type { Metric } from "@/api/coachPhysical";
import { Button } from "@/components/ui/Button";
import { t } from "@/i18n";
import { splitBattery } from "../physical/fitness";

interface MetricChooserProps {
	readonly metrics: readonly Metric[];
	/** The escalão's tests by code; the others fold away. Left out, every test shows. */
	readonly battery?: readonly string[];
	readonly selectedIds: readonly string[];
	readonly onToggle: (metricId: string) => void;
	readonly onAdd: () => void;
}

/** Picks which of the club's tests this session records, and offers to add a new one. */
export function MetricChooser({
	metrics,
	battery,
	selectedIds,
	onToggle,
	onAdd,
}: MetricChooserProps) {
	const groups = splitBattery(metrics, battery);
	const chip = (m: Metric) => {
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
	};
	// A test already chosen stays open, or it could be unticked only by knowing where it hides.
	const othersOpen = groups.others.some((m) => selectedIds.includes(m.id));
	return (
		<fieldset className="relative space-y-2">
			<legend className="text-label text-on-surface-variant">
				{battery ? t("coach.physical.assessment.battery") : t("coach.physical.assessment.metrics")}
			</legend>
			<div className="flex flex-wrap items-center gap-2">
				{groups.battery.map(chip)}
				<Button type="button" variant="ghost" size="sm" onClick={onAdd}>
					{t("coach.physical.assessment.addMetric")}
				</Button>
			</div>
			{groups.others.length > 0 && (
				<details open={othersOpen}>
					<summary className="flex min-h-11 cursor-pointer items-center text-sm text-text-light">
						{t("coach.physical.assessment.otherTests")}
					</summary>
					<div className="flex flex-wrap items-center gap-2 pt-1">{groups.others.map(chip)}</div>
				</details>
			)}
		</fieldset>
	);
}
