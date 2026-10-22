/**
 * Barrel re-export for backward compatibility.
 * Import directly from domain files (@/api/athletes, @/api/coaches, etc.) in new code.
 */

export type {
	ActivityEnrolledAthlete,
	AdminActivity,
	CreateActivityRequest,
	DeleteActivityResponse,
} from "./activities";
export {
	createActivity,
	createLocation,
	createProgram,
	createSport,
	deleteActivity,
	deleteLocation,
	deleteProgram,
	deleteSport,
	fetchActivityAthletes,
	fetchAdminActivities,
	fetchAdminActivity,
	fetchLevelsBySport,
	fetchLocations,
	fetchPrograms,
	fetchSports,
	updateActivity,
} from "./activities";
export type {
	AthleteDetail,
	AthleteDocument,
	AthleteEnrollmentHistoryEntry,
	AthleteEnrollmentSelection,
	AthleteListItem,
	AthleteParent,
	AthleteSibling,
	UpdateAthleteRequest,
} from "./athletes";
export {
	clearAthleteFeeOverride,
	createAthlete,
	deleteAthlete,
	fetchAthleteById,
	fetchAthletePayments,
	fetchAthletes,
	linkSibling,
	setAthleteFeeOverride,
	unlinkSibling,
	updateAthlete,
} from "./athletes";
export type {
	Coach,
	CoachAccountStatus,
	CoachDetail,
	CoachKind,
	UefaGrade,
	UpdateCoachRequest,
} from "./coaches";
export {
	createCoach,
	deactivateCoach,
	deleteCoach,
	fetchCoachById,
	fetchCoaches,
	inviteCoach,
	reactivateCoach,
	resendCoachInvite,
	updateCoach,
} from "./coaches";
export type {
	CoachPayment,
	CoachPaymentKind,
	CreateCoachPaymentRequest,
	UpdateCoachPaymentRequest,
} from "./coachPayments";
export {
	createCoachPayment,
	deleteCoachPayment,
	fetchCoachPayments,
	updateCoachPayment,
} from "./coachPayments";
export type {
	AthleteAdmin,
	CreateAdminEnrollmentRequest,
	DeleteEnrollmentResponse,
	EnrollmentSelectionAdmin,
	EnrollmentSubmissionAdmin,
	UpdateAdminEnrollmentRequest,
} from "./enrollments";
export {
	clearEnrollmentFeeOverride,
	createAdminEnrollment,
	deleteAdminEnrollment,
	fetchAdminEnrollments,
	setEnrollmentFeeOverride,
	updateAdminEnrollment,
} from "./enrollments";
export type {
	CreateParentRequest,
	ParentAthlete,
	ParentAthleteEnrollmentFee,
	ParentDetail,
	ParentListItem,
	ParentSearchAthlete,
	ParentSearchResult,
	UpdateParentRequest,
} from "./parents";
export {
	createParent,
	deleteParent,
	fetchParentById,
	fetchParents,
	restoreParent,
	searchParents,
	updateParent,
} from "./parents";
export type {
	AthletePaymentOverview,
	DiscountLine,
	EnrollmentPayment,
	FeeBreakdown,
	FeeOverrideInfo,
} from "./payments";
export type { CreateSeasonRequest, Season, SeasonCoach } from "./seasons";
export {
	activateSeason,
	assignSeasonCoach,
	createSeason,
	deleteSeason,
	fetchSeasonCoaches,
	fetchSeasons,
	unassignSeasonCoach,
} from "./seasons";
export type { AssociationSettings } from "./settings";
export { fetchSettings, updateSettings } from "./settings";
