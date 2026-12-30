import type { AdminActivity } from "@/api/activities";
import type { AlertItems, AlertKind, AlertSections } from "@/api/adminNotifications";
import type { Gender } from "@/api/coaches";
import type { EnrollmentSubmissionAdmin } from "@/api/enrollments";
import {
	ALERT_LINKS,
	type AlertLink,
	type LinkedKind,
} from "@/features/admin/notifications/alertLinks";
import { isResolvable, type ResolvableKind } from "@/features/admin/notifications/ResolvableItems";
import { ageAt, parseLocalDate, toIsoDate } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { byName, byPt } from "@/utils/portugueseOrder";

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
		.sort((x, y) => x.startTime.localeCompare(y.startTime) || byPt(x.sport, y.sport));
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
	return result.sort((x, y) => x.inDays - y.inDays || byName(x, y));
}

// --- Needs attention ---

export type AttentionKey = "noCoach" | AlertKind;

/** One case: who or what it is about, and the page to see to it on. */
export interface AttentionItem extends AlertLink {
	detail?: string;
}

export interface AttentionGroup {
	key: AttentionKey;
	total: number;
	/** Empty for a group settled from its rows. */
	items: AttentionItem[];
	/** A list page showing all of them, when there is one. */
	seeAllTo?: string;
	/** Settled from the rows themselves, as in the notification bell, rather than from a page. */
	resolvable?: ResolvableKind;
}

/** What the dashboard adds to an alert: a word on each case, and the page that lists them all. */
interface AlertGroup<T> {
	detail?: (item: T) => string;
	seeAllTo?: string;
}

type LinkedGroups = { [K in LinkedKind]: AlertGroup<AlertItems[K]> };

/**
 * Every section of the bell and the unplaced athletes, most blocking first; null for the ones
 * settled from their rows. One that is left out does not compile.
 */
const ALERT_GROUPS: LinkedGroups & Record<ResolvableKind, null> = {
	ccExpiry: { seeAllTo: "/admin/atletas?cc=alert" },
	teamCcExpiry: {},
	guardianCcExpiry: {},
	waitlist: { detail: (item) => item.activity },
	cancelledToSettle: null,
	campBillingGaps: { detail: (item) => item.editionName },
	campRefunds: { detail: (item) => `${money(item.amount)} · ${item.editionName}` },
	shopOrders: { detail: (item) => money(item.amount) },
	shopRefunds: { detail: (item) => money(item.amount) },
	duplicates: null,
	emailChangeRequests: null,
	siblingClaims: null,
	coachChildClaims: null,
	educatorChildClaims: null,
	feriasSiblingClaims: { detail: (item) => item.editionName },
	feriasEducatorClaims: { detail: (item) => item.editionName },
	parentChanges: null,
	gamesMissingResult: { detail: (item) => item.opponent },
	unplaced: { detail: (item) => `${item.sport} · ${item.level}` },
	kitsAbovePrice: { seeAllTo: "/admin/equipamentos?config=kits" },
	parentArchived: {},
	parentReactivated: {},
};

function linkedGroup<K extends LinkedKind>(kind: K, sections: AlertSections): AttentionGroup {
	const groups: LinkedGroups = ALERT_GROUPS;
	const { detail, seeAllTo } = groups[kind];
	const section = sections[kind];
	return {
		key: kind,
		total: section?.total ?? 0,
		items: (section?.items ?? []).map((item) => ({
			...ALERT_LINKS[kind](item),
			detail: detail?.(item),
		})),
		seeAllTo,
	};
}

/**
 * Everything waiting on the admin, most blocking first: every section of the notification bell,
 * each case linking where the bell links it, plus the activities nobody coaches. Empty groups are
 * left out.
 */
export function attentionGroups(
	notifications: AlertSections | null,
	activities: AdminActivity[] | null,
): AttentionGroup[] {
	const noCoach = (activities ?? []).filter((a) => !a.coach);
	const sections = notifications ?? {};
	const alerts = (Object.keys(ALERT_GROUPS) as AlertKind[]).map(
		(kind): AttentionGroup =>
			isResolvable(kind)
				? { key: kind, total: sections[kind]?.total ?? 0, items: [], resolvable: kind }
				: linkedGroup(kind, sections),
	);
	return [
		{
			key: "noCoach" as const,
			total: noCoach.length,
			items: noCoach.map((a) => ({
				id: a.id,
				name: `${a.sport} · ${a.level}`,
				to: `/admin/atividades/${a.id}`,
			})),
		},
		...alerts,
	].filter((group) => group.total > 0);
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
		.sort((x, y) => y.count - x.count || byPt(x.sport, y.sport));
}
