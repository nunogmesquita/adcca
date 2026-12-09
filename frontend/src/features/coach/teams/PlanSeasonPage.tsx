import { useState } from "react";
import { useNavigate } from "react-router";
import { deleteBlock, type TrainingBlock, updateBlock } from "@/api/coachPlan";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { monthsBetween } from "../calendar/calendarDates";
import { competitionLabel } from "../competitions";
import { BlockDialog } from "../components/BlockDialog";
import { PlanBand } from "../components/PlanBand";
import { YearGrid } from "../components/YearGrid";
import { seasonLabel } from "../plan/seasonPlan";
import { usePlanOutlet } from "./PlansLayout";
import { useTeamContext } from "./TeamContext";

/** The season on one sheet, with the blocks that divide it; a block opens to change or remove it. */
export function PlanSeasonPage() {
	const { teamId, teamName, competitions = [] } = useTeamContext();
	const { plan, calendar, today, reload, setFocus } = usePlanOutlet();
	const readOnly = useReadOnly();
	const navigate = useNavigate();
	const [editing, setEditing] = useState<TrainingBlock | null>(null);
	const { settings, events, blackouts } = calendar;
	const season = seasonLabel(settings);

	return (
		<div className="space-y-3">
			<section
				className="border border-border bg-surface"
				aria-label={t("coach.yearPlan.yearTitle")}
			>
				<PlanBand team={teamName} title={t("coach.yearPlan.yearTitle")} detail={season} />
				{competitions.length > 0 && (
					<ul className="space-y-1 border-b border-border px-3 py-2 text-sm text-on-surface">
						{competitions.map((c) => (
							<li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
								<span className="font-semibold">{competitionLabel(c)}</span>
								{c.resultsUrl && (
									<a
										href={c.resultsUrl}
										target="_blank"
										rel="noopener noreferrer"
										className="font-medium text-primary hover:underline"
									>
										{t("coach.competition.officialResults")}
									</a>
								)}
							</li>
						))}
					</ul>
				)}
				<div className="p-3">
					<YearGrid
						months={monthsBetween(settings.trainingStart, settings.trainingEnd)}
						today={today}
						plan={plan}
						events={events}
						blackouts={blackouts}
						seasonStart={settings.trainingStart}
						onSelectDay={(day) => {
							setFocus(day);
							navigate("../microciclo");
						}}
						onSelectBlock={(block) => !readOnly && setEditing(block)}
					/>
				</div>
			</section>
			{editing && (
				<BlockDialog
					block={editing}
					onClose={() => setEditing(null)}
					onSave={async (input) => {
						await updateBlock(teamId, editing.id, input);
						await reload();
					}}
					onDelete={async () => {
						await deleteBlock(teamId, editing.id);
						await reload();
					}}
				/>
			)}
		</div>
	);
}
