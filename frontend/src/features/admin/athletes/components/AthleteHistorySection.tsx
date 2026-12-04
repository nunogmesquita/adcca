import { useEffect, useState } from "react";
import { type AthleteEvent, fetchAthleteHistory } from "@/api/athleteLifecycle";
import { LoadingState, Timeline, type TimelineItem } from "@/components/ui";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import { t } from "@/i18n";
import { formatDateTime } from "@/utils/dateUtils";
import { genderKey } from "@/utils/genderKey";

/** "admin:<email>" → "Secretaria (email)", "parent:<email>" → "Encarregado (email)". */
function actorLabel(actor: string): string {
	const [kind, ...rest] = actor.split(":");
	const who = rest.join(":");
	if (kind === "admin") return t("admin.athletes.lifecycle.actor.admin", { who });
	if (kind === "parent") return t("admin.athletes.lifecycle.actor.parent", { who });
	return t("admin.athletes.lifecycle.actor.system");
}

function toItem(event: AthleteEvent, index: number, athleteGender: string): TimelineItem {
	const g = genderKey(athleteGender);
	const type =
		event.type === "ARCHIVED"
			? t(`gendered.${g}.eventArchived`)
			: event.type === "RESTORED"
				? t(`gendered.${g}.eventRestored`)
				: event.type === "HARD_DELETED"
					? t(`gendered.${g}.eventHardDeleted`)
					: t(`admin.athletes.lifecycle.type.${event.type}`);
	const reason = event.reason ? ` · ${t(`admin.athletes.lifecycle.reason.${event.reason}`)}` : "";
	const from = event.details?.fromParentName;
	const to = event.details?.toParentName;
	const change = from && to ? ` · ${from} → ${to}` : "";
	return {
		id: `${event.createdAt}-${index}`,
		title: `${type}${reason}${change}`,
		detail: actorLabel(event.actor),
		when: formatDateTime(event.createdAt),
	};
}

/** The athlete's lifecycle history: archived, restored, guardian changed. */
export function AthleteHistorySection({
	athleteId,
	athleteGender,
	refreshKey,
}: Readonly<{ athleteId: string; athleteGender: string; refreshKey?: unknown }>) {
	const [events, setEvents] = useState<AthleteEvent[] | null>(null);

	useEffect(() => {
		void refreshKey;
		fetchAthleteHistory(athleteId).then(setEvents).catch(reportRequestFailure);
	}, [athleteId, refreshKey]);

	if (events === null) return <LoadingState />;
	return (
		<Timeline
			items={events.map((event, index) => toItem(event, index, athleteGender))}
			emptyMessage={t("admin.athletes.lifecycle.empty")}
		/>
	);
}
