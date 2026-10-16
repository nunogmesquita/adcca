import { parseLocalDate, todayIso } from "@/utils/dateUtils";

export type LicenseStatus = "expired" | "expiring";

/** How many days before it ends a licence starts to count as expiring; matches the admin's alert. */
export const LICENSE_WARNING_DAYS = 30;

/**
 * Whether a licence valid through [validUntil] has run out, runs out within a month, or is fine
 * (null). A licence valid through today has not expired yet.
 */
export function licenseStatus(
	validUntil: string | null | undefined,
	today: string = todayIso(),
): LicenseStatus | null {
	if (!validUntil) return null;
	if (validUntil < today) return "expired";
	const limit = parseLocalDate(today);
	limit.setDate(limit.getDate() + LICENSE_WARNING_DAYS);
	return parseLocalDate(validUntil) <= limit ? "expiring" : null;
}
