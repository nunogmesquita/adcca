import type { Metric } from "@/api/coachPhysical";
import { CreateButton } from "@/components/ui/CreateButton";
import { Icon } from "@/components/ui/Icon";
import { t } from "@/i18n";
import { splitBattery } from "../physical/fitness";
import { groupTests } from "../physical/testInfo";

interface MetricChooserProps {
	readonly metrics: readonly Metric[];
	/** The escalão's tests by code; the others fold away. Left out, every test shows. */
	readonly battery?: readonly string[];
	readonly selectedIds: readonly string[];
	readonly onToggle: (metricId: string) => void;
	/** Opens what a test measures and how it is run. */
	readonly onExplain: (metric: Metric) => void;
	readonly onAdd: () => void;
}

/** Picks which of the club's tests this session records, explains each, and offers to add a new one. */
export function MetricChooser({
	metrics,
	battery,
	selectedIds,
	onToggle,
	onExplain,
	onAdd,
}: MetricChooserProps) {
	const split = splitBattery(metrics, battery);
	const chip = (m: Metric) => {
		const on = selectedIds.includes(m.id);
		return (
			<span
				key={m.id}
				className={`inline-flex max-w-full border ${on ? "border-navy-fill bg-navy-fill text-on-navy-fill" : "border-outline bg-surface text-on-surface"}`}
			>
				<label className="relative flex min-w-0">
					<input
						type="checkbox"
						checked={on}
						onChange={() => onToggle(m.id)}
						className="peer sr-only"
					/>
					<span
						className={`flex min-h-11 cursor-pointer items-center gap-1.5 px-3.5 text-sm font-medium transition peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary peer-disabled:cursor-default ${on ? "" : "hover:bg-surface-dim"}`}
					>
						{on && <Icon name="check" size={18} />}
						{m.name}
					</span>
				</label>
				<button
					type="button"
					aria-label={t("coach.physical.test.explain", { name: m.name })}
					onClick={() => onExplain(m)}
					className={`flex w-11 shrink-0 cursor-pointer items-center justify-center border-l transition focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${on ? "border-on-navy-fill/30 hover:bg-on-navy-fill/10" : "border-border hover:bg-surface-dim"}`}
				>
					<Icon name="info" size={20} />
				</button>
			</span>
		);
	};
	const groups = (tests: readonly Metric[]) =>
		groupTests(tests).map((group) => {
			const name = t(`coach.physical.test.group.${group.key}`);
			return (
				<div
					key={group.key}
					className="grid grid-cols-1 gap-x-4 gap-y-1.5 border-b border-border py-3 sm:grid-cols-[9rem_minmax(0,1fr)]"
				>
					<p className="text-sm font-semibold text-on-surface sm:pt-3">{name}</p>
					<div className="flex min-w-0 flex-wrap gap-2">{group.tests.map(chip)}</div>
				</div>
			);
		});
	// A test already chosen stays open, or it could be unticked only by knowing where it hides.
	const othersOpen = split.others.some((m) => selectedIds.includes(m.id));
	return (
		<fieldset className="relative min-w-0">
			<legend className="text-label text-on-surface-variant">
				{battery ? t("coach.physical.assessment.battery") : t("coach.physical.assessment.metrics")}
			</legend>
			<p className="mt-1 text-sm text-text-light">{t("coach.physical.assessment.metricsHint")}</p>
			{groups(split.battery)}
			{split.others.length > 0 && (
				<details open={othersOpen}>
					<summary className="flex min-h-11 cursor-pointer items-center text-sm text-text-light">
						{t("coach.physical.assessment.otherTests")}
					</summary>
					{groups(split.others)}
				</details>
			)}
			<div className="mt-3">
				<CreateButton inSection label={t("coach.physical.assessment.addMetric")} onClick={onAdd} />
			</div>
		</fieldset>
	);
}
