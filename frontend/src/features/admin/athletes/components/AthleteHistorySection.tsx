import { useEffect, useState } from "react";
import {
	type AthleteEvent,
	type AthleteEventType,
	fetchAthleteHistory,
} from "@/api/athleteLifecycle";
import { LoadingState, Timeline, type TimelineItem } from "@/components/ui";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import { t } from "@/i18n";
import { formatDateTime } from "@/utils/dateUtils";
import { genderKey } from "@/utils/genderKey";

type ActivityEventType = Extract<AthleteEventType, `ACTIVITY_${string}`>;

/** "admin:<email>" → "Secretaria (email)", "parent:<email>" → "Encarregado (email)". */
function actorLabel(actor: string): string {
	const [kind, ...rest] = actor.split(":");
	const who = rest.join(":");
	if (kind === "admin") return t("admin.athletes.lifecycle.actor.admin", { who });
	if (kind === "parent") return t("admin.athletes.lifecycle.actor.parent", { who });
	return t("admin.athletes.lifecycle.actor.system");
}

/** "Atividade adicionada: Futsal · Iniciados (2026/2027, em lista de espera)". */
function activityTitle(type: ActivityEventType, details: AthleteEvent["details"]): string {
	const label = t(`admin.athletes.lifecycle.type.${type}`);
	// An erased athlete's history keeps what happened, without the details.
	if (!details) return label;
	const waitlisted = details.waitlisted && t("admin.athletes.lifecycle.waitlisted");
	const place = [details.season, waitlisted].filter(Boolean).join(", ");
	if (details.to) return `${label}: ${details.from} → ${details.to} (${place})`;
	const name = `${details.activity} (${place})`;
	if (type !== "ACTIVITY_CHANGED") return `${label}: ${name}`;
	const none = t("admin.athletes.lifecycle.noTeam");
	return t("admin.athletes.lifecycle.teamsChanged", {
		name,
		from: details.teamsFrom ?? none,
		to: details.teamsTo ?? none,
	});
}

function titleOf(event: AthleteEvent, athleteGender: string): string {
	const g = genderKey(athleteGender);
	switch (event.type) {
		case "ACTIVITY_ADDED":
		case "ACTIVITY_CHANGED":
		case "ACTIVITY_REMOVED":
			return activityTitle(event.type, event.details);
		case "ARCHIVED": {
			const reason = event.reason && ` · ${t(`admin.athletes.lifecycle.reason.${event.reason}`)}`;
			return `${t(`gendered.${g}.eventArchived`)}${reason ?? ""}`;
		}
		case "RESTORED":
			return t(`gendered.${g}.eventRestored`);
		case "HARD_DELETED":
			return t(`gendered.${g}.eventHardDeleted`);
		case "ANONYMIZED":
			return t("admin.athletes.lifecycle.type.ANONYMIZED");
		case "PARENT_CHANGED": {
			const from = event.details?.fromParentName;
			const to = event.details?.toParentName;
			const change = from && to ? ` · ${from} → ${to}` : "";
			return `${t("admin.athletes.lifecycle.type.PARENT_CHANGED")}${change}`;
		}
	}
}

const toItem = (event: AthleteEvent, index: number, athleteGender: string): TimelineItem => ({
	id: `${event.createdAt}-${index}`,
	title: titleOf(event, athleteGender),
	detail: actorLabel(event.actor),
	when: formatDateTime(event.createdAt),
});

/** The athlete's history: archived, restored, guardian changed, and changes to their activities. */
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
