import type {
	EnrollmentSubmissionAdmin,
	SentActivity,
	SentAthlete,
	SentEnrollment,
	SentParent,
} from "@/api/enrollments";

const ATHLETE: SentAthlete = {
	name: "João Silva",
	birthDate: "2015-03-10",
	gender: "M",
	schoolYear: "ANO_4",
	phone: null,
	nif: null,
	cc: null,
	ccValidity: null,
	address: null,
	zipCode: null,
	city: null,
	height: null,
	weight: null,
	isCaldinhasStudent: false,
};
const PARENT: SentParent = {
	name: "Maria Silva",
	email: "maria@example.com",
	phone: "912345678",
	nif: null,
	cc: null,
	ccValidity: null,
	relation: "MAE",
	whatsAppConsent: "true",
};

export const sentActivity = (over: Partial<SentActivity> = {}): SentActivity => ({
	sport: "Futsal",
	level: "Petizes",
	status: "ACTIVE",
	monthlyFee: "28.00",
	...over,
});

/** An enrolment a parent sent; what a test does not say is João's, enrolled by his mother. */
export function sentEnrollment({
	athlete,
	parent,
	activities = [sentActivity()],
	consents = { data: true, image: true },
	observations = null,
	...over
}: Partial<Omit<EnrollmentSubmissionAdmin, "sent">> & {
	athlete?: Partial<SentAthlete>;
	parent?: Partial<SentParent>;
	activities?: SentActivity[];
	consents?: SentEnrollment["consents"];
	observations?: string | null;
} = {}): EnrollmentSubmissionAdmin {
	return {
		id: "sub-1",
		athleteId: "ath-1",
		season: "2026/2027",
		createdAt: "2026-07-01T10:00:00Z",
		byClub: false,
		selections: [],
		...over,
		sent: {
			athlete: { ...ATHLETE, ...athlete },
			parent: { ...PARENT, ...parent },
			activities,
			consents,
			observations,
		},
	};
}
