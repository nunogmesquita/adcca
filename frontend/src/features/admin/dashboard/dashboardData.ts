import type { AdminActivity } from "@/api/activities";
import type { AdminNotifications } from "@/api/adminNotifications";
import type { Gender } from "@/api/coaches";
import type { EnrollmentSubmissionAdmin } from "@/api/enrollments";
import type { ResolvableKind } from "@/features/admin/notifications/ResolvableItems";
import { ageAt, parseLocalDate, toIsoDate } from "@/utils/dateUtils";

const WEEKDAY_KEYS = [
	"SUNDAY",
	"MONDAY",
	"TUESDAY",
	"WEDNESDAY",
	"THURSDAY",
	"FRIDAY",
	"SATURDAY",
] as const;

const DAY_MS = 24 * 60 * 60 * 1000;

// --- Headline numbers ---

export interface SeasonNumbers {
	/** Activities athletes are enrolled in now: one per active enrollment, cancelled ones left out. */
	enrollments: number;
	enrollmentsLast7Days: number;
}

export interface AthleteCounts {
	athletes: number;
	boys: number;
	girls: number;
}

/** Every active athlete of the season, whether or not they have an enrollment yet. */
export function athleteCounts(athletes: { gender: string }[]): AthleteCounts {
	return {
		athletes: athletes.length,
		boys: athletes.filter((a) => a.gender === "M").length,
		girls: athletes.filter((a) => a.gender === "F").length,
	};
}

/** The enrollments of a submission that are active now. */
function activeCount(e: EnrollmentSubmissionAdmin): number {
	return e.selections.filter((s) => s.status === "ACTIVE").length;
}

/** Counts behind the dashboard's headline numbers, from the season's enrollments. */
export function seasonNumbers(
	enrollments: EnrollmentSubmissionAdmin[],
	today: Date = new Date(),
): SeasonNumbers {
	const weekAgo = today.getTime() - 7 * DAY_MS;
	let total = 0;
	let recent = 0;
	for (const e of enrollments) {
		total += activeCount(e);
		if (new Date(e.createdAt).getTime() >= weekAgo) recent += activeCount(e);
	}
	return {
		enrollments: total,
		enrollmentsLast7Days: recent,
	};
}

// --- Today's sessions ---

export interface Session {
	activityId: string;
	sport: string;
	level: string;
	location: string;
	coach: string | null;
	startTime: string;
	endTime: string;
}

/** Every scheduled session on [date]'s weekday, earliest first. */
export function sessionsOn(activities: AdminActivity[], date: Date): Session[] {
	const weekday = WEEKDAY_KEYS[date.getDay()];
	return activities
		.flatMap((a) =>
			a.schedule
				.filter((slot) => slot.weekday === weekday)
				.map((slot) => ({
					activityId: a.id,
					sport: a.sport,
					level: a.level,
					location: a.location,
					coach: a.coach,
					startTime: slot.startTime,
					endTime: slot.endTime,
				})),
		)
		.sort((x, y) => x.startTime.localeCompare(y.startTime) || x.sport.localeCompare(y.sport, "pt"));
}

// --- Enrollment trend ---

export interface TrendPoint {
	/** Monday of the week, "YYYY-MM-DD". */
	week: string;
	/** Enrollments made up to the end of that week. */
	total: number;
}

function mondayOf(date: Date): Date {
	const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
	d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
	return d;
}

/**
 * Running total of active enrollments (one per activity), week by week, from the week of the first
 * enrollment to the week of [today]. Weeks without new enrollments repeat the total, so the line
 * shows a quiet spell as flat instead of skipping it.
 */
export function enrollmentTrend(
	enrollments: EnrollmentSubmissionAdmin[],
	today: Date = new Date(),
): TrendPoint[] {
	if (enrollments.length === 0) return [];
	const perWeek = new Map<string, number>();
	let first = Number.POSITIVE_INFINITY;
	for (const e of enrollments) {
		const created = new Date(e.createdAt);
		const week = toIsoDate(mondayOf(created));
		perWeek.set(week, (perWeek.get(week) ?? 0) + activeCount(e));
		first = Math.min(first, mondayOf(created).getTime());
	}
	const points: TrendPoint[] = [];
	let total = 0;
	const last = mondayOf(today);
	for (const week = new Date(first); week <= last; week.setDate(week.getDate() + 7)) {
		const key = toIsoDate(week);
		total += perWeek.get(key) ?? 0;
		points.push({ week: key, total });
	}
	return points;
}

// --- Capacity ---

export interface CapacityRow {
	activityId: string;
	label: string;
	enrolled: number;
	max: number;
	/** enrolled / max, capped at 1. */
	fill: number;
	waitlisted: number;
}

/** Activities with a place limit, fullest first; ties go to the longer waitlist. */
export function capacityRanking(activities: AdminActivity[], limit = 6): CapacityRow[] {
	return activities
		.filter((a): a is AdminActivity & { maxAthletes: number } => (a.maxAthletes ?? 0) > 0)
		.map((a) => ({
			activityId: a.id,
			label: `${a.sport} · ${a.level}`,
			enrolled: a.enrolledAthleteCount,
			max: a.maxAthletes,
			fill: Math.min(1, a.enrolledAthleteCount / a.maxAthletes),
			waitlisted: a.waitlistedAthleteCount,
		}))
		.sort((x, y) => y.fill - x.fill || y.waitlisted - x.waitlisted)
		.slice(0, limit);
}

// --- Birthdays ---

export interface Person {
	id: string;
	name: string;
	birthDate: string | null;
	to: string;
	isCoach: boolean;
	/** For a coach: Treinador or Treinadora. */
	gender?: Gender | null;
}

export interface UpcomingBirthday extends Person {
	birthDate: string;
	/** The birthday's date this time round. */
	date: Date;
	/** 0 today, 1 tomorrow, ... */
	inDays: number;
	/** Age reached on that day. */
	turns: number;
}

/** People whose birthday falls within [days] days from [today] (today included), soonest first. */
export function upcomingBirthdays(
	people: Person[],
	today: Date = new Date(),
	days = 7,
): UpcomingBirthday[] {
	const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
	const result: UpcomingBirthday[] = [];
	for (const person of people) {
		if (!person.birthDate) continue;
		const birth = parseLocalDate(person.birthDate);
		// 29 February falls on 1 March in other years, as Date rolls it over.
		let next = new Date(start.getFullYear(), birth.getMonth(), birth.getDate());
		if (next < start) next = new Date(start.getFullYear() + 1, birth.getMonth(), birth.getDate());
		const inDays = Math.round((next.getTime() - start.getTime()) / DAY_MS);
		if (inDays >= days) continue;
		result.push({
			...person,
			birthDate: person.birthDate,
			date: next,
			inDays,
			turns: ageAt(person.birthDate, next),
		});
	}
	return result.sort((x, y) => x.inDays - y.inDays || x.name.localeCompare(y.name, "pt"));
}

// --- Needs attention ---

export type AttentionKey =
	| "noCoach"
	| "ccExpiry"
	| "teamCcExpiry"
	| "guardianCcExpiry"
	| "waitlist"
	| "cancelledToSettle"
	| "duplicates"
	| "kitsAbovePrice"
	| "unplaced"
	| "emailChangeRequests"
	| "parentChanges"
	| "siblingClaims"
	| "coachChildClaims"
	| "educatorChildClaims"
	| "gamesMissingResult"
	| "parentArchived";

export interface AttentionItem {
	id: string;
	label: string;
	detail?: string;
	to?: string;
}

export interface AttentionGroup {
	key: AttentionKey;
	total: number;
	items: AttentionItem[];
	/** A list page showing all of them, when there is one. */
	seeAllTo?: string;
	/** Settled from the rows themselves, as in the notification bell, rather than from a page. */
	resolvable?: ResolvableKind;
}

/**
 * Everything waiting on the admin, most blocking first: every section of the notification bell,
 * each case linking where the bell links it, plus the activities nobody coaches. Empty groups are
 * left out.
 */
export function attentionGroups(
	notifications: AdminNotifications | null,
	activities: AdminActivity[] | null,
): AttentionGroup[] {
	const groups: AttentionGroup[] = [];
	const noCoach = (activities ?? []).filter((a) => !a.coach);
	groups.push({
		key: "noCoach",
		total: noCoach.length,
		items: noCoach.map((a) => ({
			id: a.id,
			label: `${a.sport} · ${a.level}`,
			to: `/admin/atividades/${a.id}`,
		})),
	});
	if (notifications) {
		// A backend from before a section existed leaves it out; read that as empty.
		const empty = { total: 0, items: [] };
		const n: AdminNotifications = {
			...notifications,
			duplicates: notifications.duplicates ?? empty,
			ccExpiry: notifications.ccExpiry ?? empty,
			teamCcExpiry: notifications.teamCcExpiry ?? empty,
			waitlist: notifications.waitlist ?? empty,
			cancelledToSettle: notifications.cancelledToSettle ?? empty,
			kitsAbovePrice: notifications.kitsAbovePrice ?? empty,
			unplaced: notifications.unplaced ?? empty,
		};
		const unplaced = n.unplaced ?? empty;
		const emailChangeRequests = n.emailChangeRequests ?? empty;
		const parentChanges = n.parentChanges ?? empty;
		const siblingClaims = n.siblingClaims ?? empty;
		const coachChildClaims = n.coachChildClaims ?? empty;
		const educatorChildClaims = n.educatorChildClaims ?? empty;
		const gamesMissingResult = n.gamesMissingResult ?? empty;
		const parentArchived = n.parentArchived ?? empty;
		const guardianCcExpiry = n.guardianCcExpiry ?? empty;
		const claimItems = (claims: typeof siblingClaims) =>
			claims.items.map((i) => ({
				id: i.athleteId,
				label: i.athleteName,
				detail: i.parentName,
				to: `/admin/atletas/${i.athleteId}`,
			}));
		groups.push(
			{
				key: "ccExpiry",
				total: n.ccExpiry.total,
				items: n.ccExpiry.items.map((i) => ({
					id: i.athleteId,
					label: i.athleteName,
					to: `/admin/atletas/${i.athleteId}`,
				})),
				seeAllTo: "/admin/atletas?cc=alert",
			},
			{
				key: "teamCcExpiry",
				total: n.teamCcExpiry.total,
				items: n.teamCcExpiry.items.map((i) => ({
					id: i.coachId,
					label: i.coachName,
					to: `/admin/equipa-tecnica/${i.coachId}`,
				})),
			},
			{
				key: "guardianCcExpiry",
				total: guardianCcExpiry.total,
				items: guardianCcExpiry.items.map((i) => ({
					id: i.parentId,
					label: i.parentName,
					to: `/admin/encarregados-educacao/${i.parentId}`,
				})),
			},
			{
				key: "waitlist",
				total: n.waitlist.total,
				items: n.waitlist.items.map((i) => ({
					id: i.enrollmentId,
					label: i.athleteName,
					detail: i.activity,
					to: `/admin/atletas/${i.athleteId}`,
				})),
			},
			{
				key: "cancelledToSettle",
				total: n.cancelledToSettle.total,
				items: n.cancelledToSettle.items.map((i) => ({
					id: i.enrollmentId,
					label: i.athleteName,
					detail: i.activity,
					to: `/admin/atletas/${i.athleteId}`,
				})),
				resolvable: "cancelledToSettle",
			},
			{
				key: "duplicates",
				total: n.duplicates.total,
				items: n.duplicates.items.map((i) => ({
					id: i.id,
					label: i.newAthleteName,
					detail: i.matchedAthleteName,
					to: `/admin/atletas/${i.newAthleteId}`,
				})),
				resolvable: "duplicates",
			},
			{
				key: "emailChangeRequests",
				total: emailChangeRequests.total,
				items: emailChangeRequests.items.map((i) => ({
					id: i.id,
					label: i.parentName,
					detail: i.requestedEmail,
					to: `/admin/encarregados-educacao/${i.parentId}`,
				})),
				resolvable: "emailChangeRequests",
			},
			{
				key: "siblingClaims",
				total: siblingClaims.total,
				items: claimItems(siblingClaims),
				resolvable: "siblingClaims",
			},
			{
				key: "coachChildClaims",
				total: coachChildClaims.total,
				items: claimItems(coachChildClaims),
				resolvable: "coachChildClaims",
			},
			{
				key: "educatorChildClaims",
				total: educatorChildClaims.total,
				items: claimItems(educatorChildClaims),
				resolvable: "educatorChildClaims",
			},
			{
				key: "parentChanges",
				total: parentChanges.total,
				items: parentChanges.items.map((i) => ({
					id: i.id,
					label: i.athleteName ?? i.parentName,
					detail: i.athleteName ? i.parentName : undefined,
					to: i.athleteId
						? `/admin/atletas/${i.athleteId}`
						: `/admin/encarregados-educacao/${i.parentId}`,
				})),
				resolvable: "parentChanges",
			},
			{
				key: "gamesMissingResult",
				total: gamesMissingResult.total,
				items: gamesMissingResult.items.map((i) => ({
					id: i.eventId,
					label: `${i.sport}, ${i.teamName}`,
					detail: i.opponent,
					to: `/admin/jogos?vista=epoca&team=${i.teamId}`,
				})),
			},
			{
				key: "unplaced",
				total: unplaced.total,
				items: unplaced.items.map((i) => ({
					id: i.enrollmentId,
					label: i.athleteName,
					detail: `${i.sport} · ${i.level}`,
					to: `/admin/equipas?${new URLSearchParams({ modalidade: i.sport, escalao: i.level })}`,
				})),
			},
			{
				key: "kitsAbovePrice",
				total: n.kitsAbovePrice.total,
				items: n.kitsAbovePrice.items.map((i) => ({ id: i.name, label: i.name })),
				seeAllTo: "/admin/equipamentos",
			},
			{
				key: "parentArchived",
				total: parentArchived.total,
				items: parentArchived.items.map((i) => ({
					id: i.athleteId,
					label: i.athleteName,
					to: `/admin/atletas/${i.athleteId}`,
				})),
			},
		);
	}
	return groups.filter((g) => g.total > 0);
}

// --- By sport ---

/** Active enrollments (one per activity) per sport, largest first. */
export function enrollmentsBySport(
	enrollments: EnrollmentSubmissionAdmin[],
): { sport: string; count: number }[] {
	const counts = new Map<string, number>();
	for (const e of enrollments) {
		for (const s of e.selections) {
			if (s.status === "ACTIVE") counts.set(s.sport, (counts.get(s.sport) ?? 0) + 1);
		}
	}
	return [...counts]
		.map(([sport, count]) => ({ sport, count }))
		.sort((x, y) => y.count - x.count || x.sport.localeCompare(y.sport, "pt"));
}
