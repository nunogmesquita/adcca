import type { AttendanceSummary } from "@/api/coachAttendance";
import type { PhysicalAthlete } from "@/api/coachPhysical";
import type { SquadAthlete } from "@/api/coachTeams";
import { Icon } from "@/components/ui";
import { Avatar } from "@/components/ui/Avatar";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { initials } from "@/utils/initials";
import { positionLabel } from "@/utils/playerPosition";
import { shortName } from "@/utils/shortName";
import { formatChange, formatLoad } from "../physical/physical";
import { AvailabilityBadge } from "./AvailabilityBadge";
import { PaperworkBadges } from "./PaperworkBadges";

interface SquadListProps {
	athletes: SquadAthlete[];
	onSelect: (athlete: SquadAthlete) => void;
	/** Attendance per athlete, when known. */
	attendance?: ReadonlyMap<string, AttendanceSummary>;
	/** This week's load and since when each is injured, for the teams that monitor it. */
	physical?: ReadonlyMap<string, PhysicalAthlete>;
	/** False below the age where positions matter. */
	showPositions?: boolean;
	/** False for sports without numbered shirts. */
	showJersey?: boolean;
}

/**
 * The squad as one row per athlete: shirt number, name, availability and a way in to the details.
 * Rows stack on a phone and never need sideways scrolling.
 */
export function SquadList({
	athletes,
	onSelect,
	attendance,
	physical,
	showPositions = true,
	showJersey = true,
}: Readonly<SquadListProps>) {
	return (
		<ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
			{athletes.map((athlete) => (
				<li key={athlete.athleteId}>
					<SquadRow
						athlete={athlete}
						onSelect={() => onSelect(athlete)}
						summary={attendance?.get(athlete.athleteId)}
						physical={physical?.get(athlete.athleteId)}
						showPositions={showPositions}
						showJersey={showJersey}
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
	physical,
	showPositions,
	showJersey,
}: Readonly<{
	athlete: SquadAthlete;
	onSelect: () => void;
	summary?: AttendanceSummary;
	physical?: PhysicalAthlete;
	showPositions: boolean;
	showJersey: boolean;
}>) {
	const note = returnNote(
		physical?.injury?.startedOn,
		athlete.injury?.description,
		athlete.injury?.expectedReturn,
	);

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
			<Avatar initial={initials(athlete.name)} photoUrl={athlete.photoUrl} alt="" size="xs" />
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
					<PaperworkBadges emd={athlete.emd} modelo2={athlete.modelo2} />
					{note && <span className="text-[11px] text-text-light">{note}</span>}
					{physical?.weekLoad != null && (
						<span className="text-[11px] text-text-light">
							{t("coach.physical.squad.weekLoad", { load: formatLoad(physical.weekLoad) })}
							{physical.weekChangePercent != null &&
								`, ${formatChange(physical.weekChangePercent)}`}
						</span>
					)}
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
	since: string | null | undefined,
	injury: string | null | undefined,
	expectedReturn: string | null | undefined,
): string | null {
	const back = expectedReturn
		? `${t("coach.plantel.returnDate")} ${formatDate(expectedReturn)}`
		: null;
	const from = since ? t("coach.physical.squad.since", { date: formatDate(since) }) : null;
	return [from, injury, back].filter(Boolean).join(" · ") || null;
}
