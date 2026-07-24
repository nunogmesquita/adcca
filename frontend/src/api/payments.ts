export interface FeeOverrideInfo {
	amount: number;
	note: string | null;
}

export interface AthletePaymentOverview {
	athleteId: string;
	athleteName: string;
	enrollments: EnrollmentPayment[];
	athleteFeeOverride: FeeOverrideInfo | null;
	totalMonthlyFee: number;
}

export interface EnrollmentPayment {
	enrollmentId: string;
	sport: string;
	level: string;
	activityId: string | null;
	feeBreakdown: FeeBreakdown;
	payments: MonthlyPayment[];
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

export interface MonthlyPayment {
	paymentId: string | null;
	referenceMonth: string;
	amount: number;
	status: string;
	paidAt: string | null;
}
