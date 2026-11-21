import { useState } from "react";
import type { ActivityEnrolledAthlete } from "@/api/activities.ts";
import { Button, ButtonLink } from "@/components/ui";
import { t } from "@/i18n";
import { buildMailtoBcc, parentEmailRecipients } from "./emailParents.ts";

/**
 * Opens the OS default mail client with all ACTIVE, non-suspended parents as
 * BCC, plus a "copy emails" fallback for when no mailto handler is registered
 * or the list is very long. Hidden entirely when there are no recipients.
 */
export function EmailParentsButton({
	athletes,
	sport,
	level,
}: Readonly<{
	athletes: ActivityEnrolledAthlete[];
	sport: string;
	level: string;
}>) {
	const [copied, setCopied] = useState(false);
	const recipients = parentEmailRecipients(athletes);

	if (recipients.length === 0) {
		return <p className="text-xs text-text-light">{t("admin.activities.detail.noParentEmails")}</p>;
	}

	const subject = t("admin.activities.detail.emailParentsSubject", { sport, level });
	const mailto = buildMailtoBcc(recipients, subject);
	const label = t("admin.activities.detail.emailParentsCount", {
		count: String(recipients.length),
	});

	async function handleCopy() {
		try {
			await navigator.clipboard.writeText(recipients.join(", "));
			setCopied(true);
			setTimeout(() => setCopied(false), 2000);
		} catch {
			// Clipboard blocked (e.g. insecure context); nothing else to do.
		}
	}

	return (
		<div className="flex flex-wrap items-center gap-3">
			{mailto && (
				<ButtonLink to={mailto} size="sm">
					{label}
				</ButtonLink>
			)}
			<Button variant="outline" size="sm" onClick={handleCopy}>
				{copied
					? t("admin.activities.detail.copiedEmails")
					: t("admin.activities.detail.copyEmails")}
			</Button>
		</div>
	);
}
