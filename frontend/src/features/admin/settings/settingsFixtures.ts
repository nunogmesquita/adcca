import type { AssociationSettings } from "@/api/settings";

/** Test data: the club's settings, with no discounts adding up and no schedule notes. */
export const associationSettings = (
	over: Partial<AssociationSettings> = {},
): AssociationSettings => ({
	siblingDiscount: 10,
	multiActivityDiscount: 10,
	coachChildDiscount: 10,
	siblingMultiActivityCumulative: false,
	siblingCoachChildCumulative: false,
	multiActivityCoachChildCumulative: false,
	educatorChildDiscount: 0,
	siblingEducatorChildCumulative: false,
	multiActivityEducatorChildCumulative: false,
	coachChildEducatorChildCumulative: false,
	paymentDayOfMonth: 1,
	paymentDueDays: 8,
	paymentGraceDays: 30,
	paymentReminderIntervalDays: 15,
	invoicesOnPaymentPage: false,
	birthdayEmailEnabled: false,
	schedulesInfoItems: [],
	...over,
});
