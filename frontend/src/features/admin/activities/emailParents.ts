import type { ActivityEnrolledAthlete } from "@/api/activities.ts";

/**
 * Recipients for the "email all enrolled parents" action: parents of ACTIVE,
 * non-suspended athletes only. Waitlisted and suspended athletes are excluded
 * because they are not currently attending. Emails are deduplicated (siblings
 * share one parent email) and returned in first-seen order.
 */
export function parentEmailRecipients(athletes: ActivityEnrolledAthlete[]): string[] {
	const seen = new Set<string>();
	const recipients: string[] = [];
	for (const athlete of athletes) {
		if (athlete.enrollmentStatus !== "ACTIVE" || athlete.suspended) continue;
		const email = athlete.parentEmail?.trim();
		if (!email) continue;
		const key = email.toLowerCase();
		if (seen.has(key)) continue;
		seen.add(key);
		recipients.push(email);
	}
	return recipients;
}

/**
 * Builds a mailto: URL with all recipients as BCC. Subject is included so the
 * admin's draft is pre-titled. Returns null when there are no recipients.
 */
export function buildMailtoBcc(recipients: string[], subject: string): string | null {
	if (recipients.length === 0) return null;
	const params = new URLSearchParams();
	params.set("bcc", recipients.join(","));
	if (subject) params.set("subject", subject);
	// URLSearchParams encodes spaces as "+"; mail clients expect %20 in mailto.
	return `mailto:?${params.toString().replace(/\+/g, "%20")}`;
}
