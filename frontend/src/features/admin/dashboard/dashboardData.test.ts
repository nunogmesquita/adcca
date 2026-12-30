import { describe, expect, it } from "vitest";
import type { AdminActivity } from "@/api/activities";
import type { AdminNotifications } from "@/api/adminNotifications";
import type { EnrollmentSubmissionAdmin } from "@/api/enrollments";
import {
	athleteCounts,
	attentionGroups,
	capacityRanking,
	enrollmentsBySport,
	enrollmentTrend,
	seasonNumbers,
	sessionsOn,
	upcomingBirthdays,
} from "./dashboardData";

function activity(overrides: Partial<AdminActivity> = {}): AdminActivity {
	return {
		id: "a1",
		sport: "Futsal",
		level: "Benjamins",
		season: "2026/2027",
		schedule: [],
		coach: "Ricardo Ferreira",
		coachId: "c1",
		kitName: null,
		price: 25,
		location: "Pavilhão",
		program: "Regular",
		birthYears: [],
		schoolYears: [],
		startDate: null,
		note: null,
		insuranceFee: null,
		annualEnrollmentFee: null,
		whatsappGroupLink: null,
		googleCalendarLink: null,
		enrolledAthleteCount: 0,
		suspendedAthleteCount: 0,
		maxAthletes: null,
		waitlistEnabled: false,
		waitlistedAthleteCount: 0,
		...overrides,
	};
}

function enrollment(
	athleteId: string,
	gender: string,
	createdAt: string,
	activities = 1,
	status = "ACTIVE",
): EnrollmentSubmissionAdmin {
	return {
		id: `${athleteId}-${createdAt}`,
		athlete: { id: athleteId, gender } as EnrollmentSubmissionAdmin["athlete"],
		createdAt,
		selections: Array.from({ length: activities }, (_, i) => ({
			enrollmentId: `${athleteId}-${i}`,
			sport: "Futsal",
			level: "Benjamins",
			status,
		})),
	} as EnrollmentSubmissionAdmin;
}

const THURSDAY = new Date(2026, 9, 22, 10, 0); // 22 Oct 2026

describe("seasonNumbers", () => {
	it("counts one enrollment per activity and each athlete once", () => {
		// Given: Ana enrolled twice (two activities, then one more), Rui once
		const enrollments = [
			enrollment("ana", "F", "2026-09-01T10:00:00Z", 2),
			enrollment("ana", "F", "2026-10-20T10:00:00Z"),
			enrollment("rui", "M", "2026-10-21T10:00:00Z"),
		];

		// When
		const numbers = seasonNumbers(enrollments, THURSDAY);

		// Then
		expect(numbers).toEqual({
			enrollments: 4,
			enrollmentsLast7Days: 2,
		});
	});

	it("counts only the activities athletes are enrolled in now", () => {
		// Given: one athlete in two activities, one in one, and some that are cancelled or waiting
		const enrollments = [
			enrollment("ana", "F", "2026-10-20T10:00:00Z", 2),
			enrollment("rui", "M", "2026-10-21T10:00:00Z"),
			enrollment("rui", "M", "2026-10-21T11:00:00Z", 2, "CANCELLED"),
			enrollment("rui", "M", "2026-10-21T12:00:00Z", 1, "WAITLISTED"),
		];

		// When
		const numbers = seasonNumbers(enrollments, THURSDAY);

		// Then
		expect(numbers.enrollments).toBe(3);
		expect(numbers.enrollmentsLast7Days).toBe(3);
	});
});

describe("athleteCounts", () => {
	it("counts every athlete by gender, enrolled or not", () => {
		expect(athleteCounts([{ gender: "M" }, { gender: "F" }, { gender: "F" }])).toEqual({
			athletes: 3,
			boys: 1,
			girls: 2,
		});
	});
});

describe("sessionsOn", () => {
	it("lists the day's sessions in time order", () => {
		// Given
		const activities = [
			activity({
				id: "late",
				schedule: [{ weekday: "THURSDAY", startTime: "19:15", endTime: "20:15" }],
			}),
			activity({
				id: "early",
				coach: null,
				schedule: [
					{ weekday: "MONDAY", startTime: "17:00", endTime: "18:00" },
					{ weekday: "THURSDAY", startTime: "17:15", endTime: "18:15" },
				],
			}),
		];

		// When
		const sessions = sessionsOn(activities, THURSDAY);

		// Then
		expect(sessions.map((s) => [s.activityId, s.startTime, s.coach])).toEqual([
			["early", "17:15", null],
			["late", "19:15", "Ricardo Ferreira"],
		]);
	});

	it("has nothing on a day without sessions", () => {
		const sunday = new Date(2026, 9, 25);
		expect(
			sessionsOn(
				[activity({ schedule: [{ weekday: "MONDAY", startTime: "17:00", endTime: "18:00" }] })],
				sunday,
			),
		).toEqual([]);
	});
});

describe("enrollmentTrend", () => {
	it("keeps a running total week by week, flat through quiet weeks", () => {
		// Given: two enrollments in the week of 5 Oct, none the next, one in the week of 19 Oct
		const enrollments = [
			enrollment("a", "F", "2026-10-06T10:00:00", 2),
			enrollment("b", "M", "2026-10-21T10:00:00"),
		];

		// When
		const trend = enrollmentTrend(enrollments, THURSDAY);

		// Then
		expect(trend).toEqual([
			{ week: "2026-10-05", total: 2 },
			{ week: "2026-10-12", total: 2 },
			{ week: "2026-10-19", total: 3 },
		]);
	});

	it("is empty without enrollments", () => {
		expect(enrollmentTrend([], THURSDAY)).toEqual([]);
	});
});

describe("capacityRanking", () => {
	it("ranks activities with a limit, fullest first, waitlist breaking ties", () => {
		// Given
		const activities = [
			activity({ id: "open", maxAthletes: 20, enrolledAthleteCount: 7 }),
			activity({ id: "unlimited", maxAthletes: null, enrolledAthleteCount: 40 }),
			activity({ id: "full", maxAthletes: 12, enrolledAthleteCount: 12 }),
			activity({
				id: "full-queue",
				maxAthletes: 10,
				enrolledAthleteCount: 11,
				waitlistedAthleteCount: 3,
			}),
		];

		// When
		const rows = capacityRanking(activities);

		// Then
		expect(rows.map((r) => [r.activityId, r.fill])).toEqual([
			["full-queue", 1],
			["full", 1],
			["open", 0.35],
		]);
	});
});

describe("upcomingBirthdays", () => {
	const person = (id: string, birthDate: string | null, isCoach = false) => ({
		id,
		name: id,
		birthDate,
		to: `/x/${id}`,
		isCoach,
	});

	it("keeps birthdays in the next seven days, soonest first, with the age reached", () => {
		// Given
		const people = [
			person("sat", "2015-10-24"),
			person("today", "2016-10-22"),
			person("next-week", "2015-10-29"),
			person("past", "2015-10-21"),
			person("unknown", null),
		];

		// When
		const upcoming = upcomingBirthdays(people, THURSDAY);

		// Then
		expect(upcoming.map((b) => [b.id, b.inDays, b.turns])).toEqual([
			["today", 0, 10],
			["sat", 2, 11],
		]);
	});

	it("looks past the end of the year", () => {
		// Given
		const newYearsEve = new Date(2026, 11, 30);

		// When
		const upcoming = upcomingBirthdays([person("jan", "2014-01-02")], newYearsEve);

		// Then
		expect(upcoming.map((b) => [b.inDays, b.turns])).toEqual([[3, 13]]);
	});
});

describe("attentionGroups", () => {
	const empty = { total: 0, items: [] };
	const notifications: AdminNotifications = {
		badgeCount: 2,
		duplicates: empty,
		ccExpiry: {
			total: 1,
			items: [
				{
					athleteId: "ath",
					athleteName: "Ana",
					ccValidity: "2026-10-01",
					status: "EXPIRED",
					renewalRequestedAt: null,
				},
			],
		},
		waitlist: empty,
		cancelledToSettle: empty,
		parentArchived: empty,
		kitsAbovePrice: empty,
		parentChanges: empty,
		emailChangeRequests: empty,
	};

	it("puts activities without a coach first and leaves out empty groups", () => {
		// When
		const groups = attentionGroups(notifications, [
			activity({ id: "x", coach: null }),
			activity({ id: "y" }),
		]);

		// Then
		expect(groups.map((g) => [g.key, g.total])).toEqual([
			["noCoach", 1],
			["ccExpiry", 1],
		]);
		expect(groups[0]?.items[0]?.to).toBe("/admin/atividades/x");
		expect(groups[1]?.seeAllTo).toBe("/admin/atletas?cc=alert");
	});

	it("covers every section of the bell, each linking where the bell does", () => {
		const ferias = {
			enrollmentId: "f1",
			childName: "Tiago",
			parentName: "Sara",
			editionName: "Natal",
			amount: 45,
		};
		const order = { orderId: "o1", orderNumber: "L-0001", buyerName: "Ana Costa", amount: 20 };
		const person = { athleteId: "a1", athleteName: "Eva", archivedAt: "2026-11-10" };
		const one = <T>(item: T) => ({ total: 1, items: [item] });

		const groups = attentionGroups(
			{
				...notifications,
				campBillingGaps: one({ ...ferias, kind: "FERIAS" }),
				campRefunds: one({ ...ferias, kind: "COLONIAS", refundId: "r1" }),
				feriasSiblingClaims: one(ferias),
				feriasEducatorClaims: one(ferias),
				shopOrders: one(order),
				shopRefunds: one({ ...order, refundId: "r2" }),
				kitsAbovePrice: one({ name: "Futsal", price: 45, itemsTotal: 40 }),
				gamesMissingResult: one({
					eventId: "g1",
					teamId: "t1",
					teamName: "Iniciados",
					sport: "Futsal",
					opponent: "SC Braga",
					startsAt: "2026-11-15T10:00:00Z",
				}),
				parentArchived: one(person),
				parentReactivated: one({ parentId: "p1", parentName: "Rosa", reactivatedAt: "2026-11-30" }),
			},
			[],
		);

		expect(groups.map((g) => [g.key, g.items[0]?.name, g.items[0]?.to])).toEqual([
			["ccExpiry", "Ana", "/admin/atletas/ath"],
			["campBillingGaps", "Tiago", "/admin/ferias-desportivas/f1"],
			["campRefunds", "Tiago", "/admin/colonias/f1"],
			["shopOrders", "L-0001, Ana Costa", "/admin/equipamentos/loja/o1"],
			["shopRefunds", "L-0001, Ana Costa", "/admin/equipamentos/loja/o1"],
			["feriasSiblingClaims", "Tiago", "/admin/ferias-desportivas/f1"],
			["feriasEducatorClaims", "Tiago", "/admin/ferias-desportivas/f1"],
			["gamesMissingResult", "Futsal, Iniciados", "/admin/jogos?vista=epoca&team=t1"],
			["kitsAbovePrice", "Kit Futsal", "/admin/equipamentos?config=kits"],
			["parentArchived", "Eva", "/admin/atletas/a1"],
			["parentReactivated", "Rosa", "/admin/encarregados-educacao/p1"],
		]);
	});

	it("leaves the ones the bell settles in place to be settled from their rows", () => {
		const claim = {
			athleteId: "a2",
			athleteName: "Rui",
			athleteGender: "M",
			parentId: "p2",
			parentName: "Rita",
		};

		const groups = attentionGroups({ siblingClaims: { total: 1, items: [claim] } }, []);

		expect(groups).toEqual([
			{ key: "siblingClaims", total: 1, items: [], resolvable: "siblingClaims" },
		]);
	});

	it("lists athletes waiting for a team, linking to their sport and level on Equipas", () => {
		const groups = attentionGroups(
			{
				...notifications,
				ccExpiry: empty,
				unplaced: {
					total: 1,
					items: [
						{
							enrollmentId: "e1",
							athleteId: "a1",
							athleteName: "Rui",
							sport: "Futsal",
							level: "Infantis",
						},
					],
				},
			},
			[],
		);

		expect(groups.map((g) => g.key)).toEqual(["unplaced"]);
		expect(groups[0]?.items[0]).toEqual({
			id: "e1",
			name: "Rui",
			detail: "Futsal · Infantis",
			to: "/admin/equipas?modalidade=Futsal&escalao=Infantis",
		});
	});

	it("still lists activities without a coach when notifications failed to load", () => {
		expect(attentionGroups(null, [activity({ coach: null })]).map((g) => g.key)).toEqual([
			"noCoach",
		]);
	});
});

describe("enrollmentsBySport", () => {
	it("counts each activity chosen under its sport, largest first", () => {
		// Given
		const futsal = enrollment("a", "F", "2026-10-01T10:00:00", 2);
		const chess = {
			...enrollment("b", "M", "2026-10-01T10:00:00"),
			selections: [{ enrollmentId: "x", sport: "Xadrez", level: "Todos", status: "ACTIVE" }],
		};

		// When / Then
		expect(enrollmentsBySport([chess, futsal])).toEqual([
			{ sport: "Futsal", count: 2 },
			{ sport: "Xadrez", count: 1 },
		]);
	});
});

describe("attentionGroups with an older backend", () => {
	it("reads a missing notification section as empty", () => {
		// Given: a response from before waitlists and kits were reported
		const partial = {
			badgeCount: 1,
			duplicates: { total: 0, items: [] },
			ccExpiry: { total: 0, items: [] },
			teamCcExpiry: { total: 0, items: [] },
		} as unknown as AdminNotifications;

		// When / Then
		expect(attentionGroups(partial, [])).toEqual([]);
	});
});
