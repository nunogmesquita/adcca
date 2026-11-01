import { useState } from "react";
import { useNavigate, useOutletContext } from "react-router";
import {
	createBlock,
	deleteBlock,
	saveSeasonPlan,
	type TrainingBlock,
	updateBlock,
} from "@/api/coachPlan";
import { Button } from "@/components/ui/Button";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { monthsBetween } from "../calendar/calendarDates";
import { BlockDialog } from "../components/BlockDialog";
import { PlanBand } from "../components/PlanBand";
import { SeasonPlanDialog } from "../components/SeasonPlanDialog";
import { YearGrid } from "../components/YearGrid";
import type { PlanOutlet } from "./PlanLayout";
import { useTeamContext } from "./TeamContext";

type Open = { kind: "season" } | { kind: "block"; block: TrainingBlock | null } | null;

/** The season on one sheet, with the blocks that divide it. */
export function PlanSeasonPage() {
	const { teamId, teamName } = useTeamContext();
	const { plan, calendar, today, reload, setFocus } = useOutletContext<PlanOutlet>();
	const readOnly = useReadOnly();
	const navigate = useNavigate();
	const [open, setOpen] = useState<Open>(null);
	const { settings, events, blackouts } = calendar;
	const season = `${settings.trainingStart.slice(0, 4)}/${settings.trainingEnd.slice(0, 4)}`;

	return (
		<div className="space-y-3">
			{!readOnly && (
				<div className="flex flex-wrap justify-end gap-2">
					<Button variant="outline" onClick={() => setOpen({ kind: "season" })}>
						{t("coach.yearPlan.seasonTitle")}
					</Button>
					<Button onClick={() => setOpen({ kind: "block", block: null })}>
						{t("coach.yearPlan.newBlock")}
					</Button>
				</div>
			)}
			<section
				className="border border-border bg-surface"
				aria-label={t("coach.yearPlan.yearTitle")}
			>
				<PlanBand team={teamName} title={t("coach.yearPlan.yearTitle")} detail={season} />
				<div className="p-3">
					<YearGrid
						months={monthsBetween(settings.trainingStart, settings.trainingEnd)}
						today={today}
						plan={plan}
						events={events}
						blackouts={blackouts}
						onSelectDay={(day) => {
							setFocus(day);
							navigate("../semana");
						}}
						onSelectBlock={(block) => !readOnly && setOpen({ kind: "block", block })}
					/>
				</div>
			</section>
			{open?.kind === "season" && (
				<SeasonPlanDialog
					plan={plan}
					onClose={() => setOpen(null)}
					onSave={async (input) => {
						await saveSeasonPlan(teamId, input);
						await reload();
					}}
				/>
			)}
			{open?.kind === "block" && (
				<BlockDialog
					block={open.block}
					onClose={() => setOpen(null)}
					onSave={async (input) => {
						if (open.block) await updateBlock(teamId, open.block.id, input);
						else await createBlock(teamId, input);
						await reload();
					}}
					onDelete={
						open.block
							? async () => {
									await deleteBlock(teamId, (open.block as TrainingBlock).id);
									await reload();
								}
							: undefined
					}
				/>
			)}
		</div>
	);
}
