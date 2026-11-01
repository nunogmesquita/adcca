import { Field } from "@/components/form/Field";
import { SelectField } from "@/components/form/SelectField";
import { t } from "@/i18n";
import { EMPHASES } from "../plan/matchDay";
import { plannedLoad } from "../plan/utPlan";

interface UtLoadPanelProps {
	readonly rpe: string;
	readonly minutes: string;
	readonly emphasis: string;
	readonly onChange: (change: { rpe?: string; minutes?: string; emphasis?: string }) => void;
}

/** What the coach expects of a session: effort times minutes is the planned load. */
export function UtLoadPanel({ rpe, minutes, emphasis, onChange }: UtLoadPanelProps) {
	const load = plannedLoad(rpe, minutes);
	return (
		<section className="space-y-3 border border-border bg-surface p-3.5">
			<h2 className="text-base font-semibold text-on-surface">{t("coach.yearPlan.plannedLoad")}</h2>
			<div className="grid grid-cols-2 gap-3">
				<Field
					label={t("coach.plan.rpe")}
					type="number"
					min="0"
					max="10"
					value={rpe}
					onChange={(value) => onChange({ rpe: value })}
				/>
				<Field
					label={t("coach.plan.minutes")}
					type="number"
					min="1"
					max="300"
					value={minutes}
					onChange={(value) => onChange({ minutes: value })}
				/>
			</div>
			{load != null && (
				<p className="font-bold tabular-nums text-on-surface">
					{t("coach.yearPlan.load", { load: String(load) })}
				</p>
			)}
			<p className="text-sm text-text-light">{t("coach.plan.loadHelp")}</p>
			<SelectField
				label={t("coach.plan.emphasis")}
				value={emphasis}
				nullable
				nullLabel="—"
				options={EMPHASES.map((value) => ({
					value,
					label: t(`coach.yearPlan.emphasis.${value}`),
				}))}
				onChange={(value) => onChange({ emphasis: value })}
			/>
		</section>
	);
}
