import type { AttendanceSummary } from "@/api/coachAttendance";
import type { SquadAthlete } from "@/api/coachTeams";
import { Icon } from "@/components/ui";
import { Avatar } from "@/components/ui/Avatar";
import { t } from "@/i18n";
import { birthQuarter, birthQuarterLabel } from "@/utils/birthQuarter";
import { formatDate } from "@/utils/dateUtils";
import { initials } from "@/utils/initials";
import { positionLabel } from "@/utils/playerPosition";
import { shortName } from "@/utils/shortName";
import { AvailabilityBadge } from "./AvailabilityBadge";
import { EmdBadge } from "./EmdBadge";

interface SquadListProps {
	athletes: SquadAthlete[];
	onSelect: (athlete: SquadAthlete) => void;
	/** Attendance per athlete, when known. */
	attendance?: ReadonlyMap<string, AttendanceSummary>;
	/** False below the age where positions matter. */
	showPositions?: boolean;
	/** False for sports without numbered shirts. */
	showJersey?: boolean;
	showBirthQuarter?: boolean;
}

/**
 * The squad as one row per athlete: shirt number, name, availability and a way in to the details.
 * Rows stack on a phone and never need sideways scrolling.
 */
export function SquadList({
	athletes,
	onSelect,
	attendance,
	showPositions = true,
	showJersey = true,
	showBirthQuarter = false,
}: Readonly<SquadListProps>) {
	return (
		<ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
			{athletes.map((athlete) => (
				<li key={athlete.athleteId}>
					<SquadRow
						athlete={athlete}
						onSelect={() => onSelect(athlete)}
						summary={attendance?.get(athlete.athleteId)}
						showPositions={showPositions}
						showJersey={showJersey}
						showBirthQuarter={showBirthQuarter}
					/>
				</li>
			))}
		</ul>
	);
}

function SquadRow({
	athlete,
	onSelect,
	summary,
	showPositions,
	showJersey,
	showBirthQuarter,
}: Readonly<{
	athlete: SquadAthlete;
	onSelect: () => void;
	summary?: AttendanceSummary;
	showPositions: boolean;
	showJersey: boolean;
	showBirthQuarter: boolean;
}>) {
	const note = returnNote(athlete.injury?.description, athlete.injury?.expectedReturn);

	return (
		<button
			type="button"
			onClick={onSelect}
			aria-label={`${athlete.name}: ${t("coach.plantel.viewDetails")}`}
			className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-start transition hover:bg-surface-dim focus-visible:bg-surface-dim"
		>
			{showJersey && (
				<span className="w-9 shrink-0 text-center font-display text-2xl leading-none text-primary">
					{athlete.jerseyNumber ?? ""}
				</span>
			)}
			<Avatar
				initial={initials(athlete.name)}
				photoUrl={athlete.photoUrl}
				alt=""
				size="sm"
				className="h-9 w-9 shrink-0 text-xs"
			/>
			<span className="min-w-0 flex-1">
				<span className="block truncate text-sm font-medium text-on-surface">
					{shortName(athlete.name)}
				</span>
				{showPositions && athlete.position && (
					<span className="block text-[11px] text-text-light">
						{positionLabel(athlete.position)}
					</span>
				)}
				<span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
					<AvailabilityBadge injury={athlete.injury} />
					{showBirthQuarter && <EmdBadge status={athlete.emd} />}
					{showBirthQuarter && (
						<span
							className="text-[11px] text-text-light"
							title={t("coach.physical.birthQuarter", {
								quarter: String(birthQuarter(athlete.birthDate)),
							})}
						>
							{birthQuarterLabel(athlete.birthDate)}
						</span>
					)}
					{note && <span className="text-[11px] text-text-light">{note}</span>}
					{summary?.percent != null && (
						<span
							className="text-[11px] text-text-light"
							title={t("coach.attendance.percentTitle", {
								attended: String(summary.attended),
								sessions: String(summary.sessions),
							})}
						>
							{t("coach.attendance.percent", { percent: String(summary.percent) })}
						</span>
					)}
				</span>
			</span>
			<Icon name="chevron_right" className="text-text-muted" />
		</button>
	);
}

function returnNote(
	injury: string | null | undefined,
	expectedReturn: string | null | undefined,
): string | null {
	const back = expectedReturn
		? `${t("coach.plantel.returnDate")} ${formatDate(expectedReturn)}`
		: null;
	return [injury, back].filter(Boolean).join(" · ") || null;
}
