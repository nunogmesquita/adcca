/** The steps in order. The activity comes first: parents arrive knowing what they want their child to do. */
export const ENROLLMENT_STEPS = [
	"activities",
	"athlete",
	"extra",
	"parent",
	"summary",
	"uploads",
] as const;

export type EnrollmentStep = (typeof ENROLLMENT_STEPS)[number];
