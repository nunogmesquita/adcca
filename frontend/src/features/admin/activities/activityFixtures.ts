import type { ActivityEnrolledAthlete, AdminActivity } from "@/api/activities";

/** Test data: a Futsal activity with a coach, and nobody enrolled yet. */
export const activityRecord = (over: Partial<AdminActivity> = {}): AdminActivity => ({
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
	...over,
});

/** An athlete with a place in an activity. */
export const enrolledAthlete = (
	over: Partial<ActivityEnrolledAthlete> = {},
): ActivityEnrolledAthlete => ({
	athleteId: "a1",
	athleteName: "Atleta",
	birthDate: "2015-01-01",
	gender: "M",
	schoolYear: "ANO_4",
	parentName: "Encarregado",
	parentEmail: "parent@example.com",
	enrollmentId: "e1",
	enrollmentStatus: "ACTIVE",
	suspended: false,
	...over,
});
