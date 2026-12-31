export interface FeeOverrideInfo {
	amount: number;
	note: string | null;
}

export interface AthletePaymentOverview {
	athleteId: string;
	athleteName: string;
	/** The active season, the only one the total is for; null before any season is active. */
	season: string | null;
	/** That season's, then any later season's. */
	enrollments: EnrollmentPayment[];
	athleteFeeOverride: FeeOverrideInfo | null;
	totalMonthlyFee: number;
}

export interface EnrollmentPayment {
	enrollmentId: string;
	season: string;
	sport: string;
	level: string;
	activityId: string | null;
	feeBreakdown: FeeBreakdown;
}

export interface FeeBreakdown {
	basePrice: number;
	discounts: DiscountLine[];
	totalMonthlyFee: number;
	isOverridden: boolean;
	overrideNote: string | null;
}

export interface DiscountLine {
	label: string;
	percentage: number;
	amount: number;
}
