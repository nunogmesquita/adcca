import type { Metric } from "@/api/coachPhysical";
import { Avatar } from "@/components/ui/Avatar";
import { t } from "@/i18n";
import { initials } from "@/utils/initials";
import type { PlayerPosition } from "@/utils/playerPosition";
import { shortName } from "@/utils/shortName";
import { goalkeeperOnly } from "../physical/fitness";
import { cellKey, NOT_APPLICABLE, parseResult, type ResultGrid } from "../physical/physical";

export interface GridAthlete {
	readonly athleteId: string;
	readonly name: string;
	readonly jerseyNumber: number | null;
	readonly photoUrl?: string | null;
	readonly position?: PlayerPosition | null;
}

interface AssessmentGridProps {
	readonly athletes: readonly GridAthlete[];
	/** The tests shown as columns. */
	readonly metrics: readonly Metric[];
	readonly grid: ResultGrid;
	/** Whether the team records positions: then only a GR can fill in the goalkeeper tests. */
	readonly positions?: boolean;
	readonly onChange: (key: string, text: string) => void;
}

/**
 * One row per athlete and one column per test: type each result, comma or point for decimals, or mark
 * it N/A. An empty cell is one still to be done.
 */
export function AssessmentGrid({
	athletes,
	metrics,
	grid,
	positions = false,
	onChange,
}: AssessmentGridProps) {
	return (
		<div className="overflow-x-auto rounded-xl border border-border bg-surface">
			<table className="w-full min-w-max text-start text-sm">
				<thead className="bg-surface-container text-xs text-text-light">
					<tr>
						<th
							scope="col"
							className="sticky left-0 z-10 bg-surface-container px-3 py-2 text-start font-medium"
						>
							{t("coach.physical.assessment.athlete")}
						</th>
						{metrics.map((m) => (
							<th key={m.id} scope="col" className="px-2 py-2 text-center font-medium">
								{m.name}
								{m.unit && <span className="block font-normal">{m.unit}</span>}
							</th>
						))}
					</tr>
				</thead>
				<tbody className="divide-y divide-border">
					{athletes.map((athlete) => (
						<tr key={athlete.athleteId}>
							<th
								scope="row"
								className="sticky left-0 z-10 bg-surface px-3 py-2 text-start font-medium text-on-surface"
							>
								<span className="flex items-center gap-2.5 whitespace-nowrap">
									<span aria-hidden="true">
										<Avatar
											initial={initials(athlete.name)}
											photoUrl={athlete.photoUrl}
											alt=""
											size="xs"
										/>
									</span>
									{athlete.jerseyNumber != null && (
										<span className="font-display text-text-light">{athlete.jerseyNumber}</span>
									)}
									{shortName(athlete.name)}
									{positions && athlete.position === "GR" && (
										<span className="text-xs text-text-light">GR</span>
									)}
								</span>
							</th>
							{metrics.map((m) => {
								const key = cellKey(athlete.athleteId, m.id);
								return (
									<td key={m.id} className="px-1.5 py-1.5 text-center">
										<Cell
											name={`${m.name}: ${athlete.name}`}
											text={grid[key] ?? ""}
											locked={positions && goalkeeperOnly(m) && athlete.position !== "GR"}
											onChange={(text) => onChange(key, text)}
										/>
									</td>
								);
							})}
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}

interface CellProps {
	readonly name: string;
	readonly text: string;
	/** A goalkeeper test of a player who is not one: what was recorded shows, nothing new goes in. */
	readonly locked: boolean;
	readonly onChange: (text: string) => void;
}

function Cell({ name, text, locked, onChange }: CellProps) {
	if (locked) {
		return (
			<span className="tabular-nums text-text-light">
				{text || t("coach.physical.assessment.goalkeepersOnly")}
			</span>
		);
	}
	const exempt = text === NOT_APPLICABLE;
	const bad = parseResult(text) === "invalid";
	return (
		<span className="mx-auto flex w-32">
			{!exempt && (
				<input
					inputMode="decimal"
					aria-label={name}
					aria-invalid={bad || undefined}
					value={text}
					onChange={(e) => onChange(e.target.value)}
					className={`min-h-11 w-20 min-w-0 border bg-surface px-2 text-center tabular-nums ${bad ? "border-status-danger-text" : "border-outline"}`}
				/>
			)}
			<button
				type="button"
				aria-pressed={exempt}
				aria-label={t("coach.physical.assessment.notApplicable", { name })}
				onClick={() => onChange(exempt ? "" : NOT_APPLICABLE)}
				className={`min-h-11 cursor-pointer border text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-default ${exempt ? "w-full border-dashed border-outline bg-surface-container text-on-surface" : "w-12 border-l-0 border-outline text-text-light hover:bg-surface-dim"}`}
			>
				{NOT_APPLICABLE}
			</button>
		</span>
	);
}
