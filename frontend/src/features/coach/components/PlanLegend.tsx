import type { ReactNode } from "react";
import { EVENT_TYPES } from "@/api/coachCalendar";
import { t } from "@/i18n";
import {
	EVENT_CLASSES,
	eventTypeLabel,
	HOLIDAY_CLASSES,
	PAUSE_CLASSES,
	UT_DONE_CLASSES,
	UT_DRAFT_CLASSES,
} from "../calendar/eventStyle";

interface PlanLegendProps {
	/** What only one of the sheets shows, after the rest. */
	readonly children?: ReactNode;
}

/** What each colour means, the same under the macrociclo, the mesociclo and the microciclo. */
export function PlanLegend({ children }: PlanLegendProps) {
	return (
		<ul
			aria-label={t("coach.yearPlan.legend")}
			className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm text-on-surface"
		>
			<LegendItem swatch={UT_DONE_CLASSES}>{t("coach.yearPlan.utDone")}</LegendItem>
			<LegendItem swatch={UT_DRAFT_CLASSES}>{t("coach.yearPlan.utDraft")}</LegendItem>
			{EVENT_TYPES.filter((kind) => kind !== "TRAINING").map((kind) => (
				<LegendItem key={kind} swatch={EVENT_CLASSES[kind]}>
					{eventTypeLabel(kind)}
				</LegendItem>
			))}
			<LegendItem swatch={HOLIDAY_CLASSES}>{t("coach.yearPlan.holiday")}</LegendItem>
			<LegendItem swatch={PAUSE_CLASSES}>{t("coach.yearPlan.pause")}</LegendItem>
			{children}
		</ul>
	);
}

interface LegendItemProps {
	/** The classes that paint the little square. */
	readonly swatch: string;
	readonly children: ReactNode;
}

export function LegendItem({ swatch, children }: LegendItemProps) {
	return (
		<li className="flex items-center gap-1.5">
			<span className={`size-4 shrink-0 ${swatch}`} aria-hidden="true" />
			{children}
		</li>
	);
}
