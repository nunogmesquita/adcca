/**
 * Barrel re-export for backward compatibility.
 * Import directly from domain files (@/api/athletes, @/api/coaches, etc.) in new code.
 */

export type {
	AthleteListItem,
	AthleteDetail,
	AthleteParent,
	AthleteEnrollmentSelection,
	AthleteEnrollmentHistoryEntry,
	AthleteDocument,
	AthleteSibling,
	UpdateAthleteRequest,
} from "./athletes";
export {
	fetchAthletes,
	fetchAthleteById,
	createAthlete,
	updateAthlete,
	deleteAthlete,
	linkSibling,
	unlinkSibling,
	fetchAthletePayments,
	setAthleteFeeOverride,
	clearAthleteFeeOverride,
} from "./athletes";

export type { Coach, CoachDetail, UpdateCoachRequest } from "./coaches";
export { fetchCoaches, fetchCoachById, createCoach, updateCoach, deleteCoach } from "./coaches";

export type {
	ParentListItem,
	ParentDetail,
	ParentAthlete,
	ParentAthleteEnrollmentFee,
	CreateParentRequest,
	UpdateParentRequest,
} from "./parents";
export { fetchParents, fetchParentById, createParent, updateParent } from "./parents";

export type {
	EnrollmentSelectionAdmin,
	AthleteAdmin,
	EnrollmentSubmissionAdmin,
	CreateAdminEnrollmentRequest,
	UpdateAdminEnrollmentRequest,
	DeleteEnrollmentResponse,
} from "./enrollments";
export {
	fetchAdminEnrollments,
	createAdminEnrollment,
	updateAdminEnrollment,
	deleteAdminEnrollment,
	setEnrollmentFeeOverride,
	clearEnrollmentFeeOverride,
} from "./enrollments";

export type {
	AdminActivity,
	CreateActivityRequest,
	DeleteActivityResponse,
	ActivityEnrolledAthlete,
} from "./activities";
export {
	fetchAdminActivities,
	createActivity,
	updateActivity,
	deleteActivity,
	fetchActivityAthletes,
	fetchSports,
	createSport,
	deleteSport,
	fetchLocations,
	createLocation,
	deleteLocation,
	fetchPrograms,
	createProgram,
	deleteProgram,
} from "./activities";

export type { Season, CreateSeasonRequest } from "./seasons";
export { fetchSeasons, createSeason, activateSeason, deleteSeason } from "./seasons";

export type { AssociationSettings } from "./settings";
export { fetchSettings, updateSettings, inviteAdmin } from "./settings";

export type {
	AthletePaymentOverview,
	EnrollmentPayment,
	FeeBreakdown,
	FeeOverrideInfo,
	DiscountLine,
	MonthlyPayment,
} from "./payments";

export { setTokenProvider } from "./authFetch";
