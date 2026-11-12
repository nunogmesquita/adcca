import type { Metric } from "@/api/coachPhysical";
import { t } from "@/i18n";
import { shortName } from "@/utils/shortName";
import { cellKey, parseResult, type ResultGrid } from "../physical/physical";

interface AssessmentGridProps {
	/** The athletes whose results can be recorded: those with the guardian's authorization. */
	readonly athletes: readonly { athleteId: string; name: string; jerseyNumber: number | null }[];
	/** The tests shown as columns. */
	readonly metrics: readonly Metric[];
	readonly grid: ResultGrid;
	readonly onChange: (key: string, text: string) => void;
}

/** One row per athlete and one column per test; type each result, comma or point for decimals. */
export function AssessmentGrid({ athletes, metrics, grid, onChange }: AssessmentGridProps) {
	return (
		<div className="overflow-x-auto rounded-xl border border-border bg-surface">
			<table className="w-full min-w-max text-start text-sm">
				<thead className="bg-surface-container text-xs text-text-light">
					<tr>
						<th
							scope="col"
							className="sticky left-0 z-10 bg-surface-container px-3 py-2 font-medium"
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
								className="sticky left-0 z-10 whitespace-nowrap bg-surface px-3 py-2 font-medium text-on-surface"
							>
								{athlete.jerseyNumber != null && (
									<span className="mr-2 font-display text-text-light">{athlete.jerseyNumber}</span>
								)}
								{shortName(athlete.name)}
							</th>
							{metrics.map((m) => {
								const key = cellKey(athlete.athleteId, m.id);
								const text = grid[key] ?? "";
								const bad = parseResult(text) === "invalid";
								return (
									<td key={m.id} className="px-1.5 py-1.5">
										<input
											inputMode="decimal"
											aria-label={`${m.name}: ${athlete.name}`}
											aria-invalid={bad || undefined}
											value={text}
											onChange={(e) => onChange(key, e.target.value)}
											className={`min-h-11 w-24 rounded border bg-surface px-2 text-center tabular-nums ${bad ? "border-status-danger-text" : "border-border"}`}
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
