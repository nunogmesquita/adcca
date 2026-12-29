import { useCallback, useState } from "react";
import { useNavigate } from "react-router";
import type { AtStake, SeriesScope, TeamEvent } from "@/api/coachCalendar";
import { Alert, ICONS } from "@/components/ui";
import { ActionList, type MenuAction } from "@/components/ui/ActionList";
import { Dialog } from "@/components/ui/Dialog";
import { t } from "@/i18n";
import { dayTitle } from "@/utils/dateUtils";
import { errorMessage } from "@/utils/errorMessage";
import { lisbonParts } from "../calendar/calendarDates";
import { eventLabel, gameDetails, gameTitle } from "../calendar/eventStyle";
import { eventHref } from "../plan/seasonPlan";
import { DeleteEventConfirm } from "./DeleteEventConfirm";
import { EventChip } from "./EventChip";

interface EventMenuDialogProps {
	readonly teamId: string;
	/** The day clicked, such as "2026-11-03". */
	readonly day: string;
	/** The event clicked, or all of a day's, to choose one of first. */
	readonly events: readonly TeamEvent[];
	/** Only shows the event and opens its page. */
	readonly readOnly?: boolean;
	readonly onEdit: (event: TeamEvent) => void;
	/** Another event on the same day. */
	readonly onAdd: (day: string) => void;
	readonly onDelete: (event: TeamEvent, scope: SeriesScope) => Promise<void>;
	readonly loadAtStake: (event: TeamEvent) => Promise<AtStake>;
	readonly onClose: () => void;
}

/** "terça-feira, 3 de novembro · 18:00–19:30 · Pavilhão". */
function whenAndWhere(event: TeamEvent): string {
	const start = lisbonParts(event.startsAt);
	const time =
		event.type === "GAME" ? start.time : `${start.time}–${lisbonParts(event.endsAt).time}`;
	return [
		dayTitle(start.date),
		event.timeTbd ? t("coach.yearPlan.hint.timeTbd") : time,
		...(event.game ? gameDetails(event.game) : []),
		event.game?.venue ?? event.location,
	]
		.filter(Boolean)
		.join(" · ");
}

/** What to do with an event of the calendar: change it, open it, add another or delete it. */
export function EventMenuDialog({
	teamId,
	day,
	events,
	readOnly = false,
	onEdit,
	onAdd,
	onDelete,
	loadAtStake,
	onClose,
}: EventMenuDialogProps) {
	const navigate = useNavigate();
	const [event, setEvent] = useState<TeamEvent | null>(
		events.length === 1 ? (events[0] ?? null) : null,
	);
	const [confirming, setConfirming] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const atStake = useCallback(() => loadAtStake(event as TeamEvent), [loadAtStake, event]);

	const add: MenuAction = {
		key: "add",
		label: t("coach.calendar.menu.add"),
		icon: ICONS.add,
		onSelect: () => onAdd(day),
	};

	if (!event) {
		return (
			<Dialog open onClose={onClose} title={dayTitle(day)} maxWidth="max-w-md">
				<ul className="space-y-1.5">
					{events.map((e) => (
						<li key={e.id}>
							<EventChip event={e} onSelect={setEvent} />
						</li>
					))}
				</ul>
				{!readOnly && <ActionList large className="-mx-3 mt-2" actions={[add]} />}
			</Dialog>
		);
	}

	const href = eventHref(teamId, event);
	const actions: MenuAction[] = [
		...(readOnly
			? []
			: [
					{
						key: "edit",
						label: t("common.edit"),
						icon: ICONS.edit,
						onSelect: () => onEdit(event),
					},
				]),
		...(href
			? [
					{
						key: "open",
						label: t("coach.calendar.menu.details"),
						icon: ICONS.forward,
						onSelect: () => navigate(href),
					},
				]
			: []),
		...(readOnly
			? []
			: [
					add,
					{
						key: "delete",
						label: t("coach.calendar.menu.delete"),
						icon: ICONS.delete,
						variant: "danger" as const,
						onSelect: () => setConfirming(true),
					},
				]),
	];

	const remove = async (scope: SeriesScope) => {
		setBusy(true);
		setError(null);
		try {
			await onDelete(event, scope);
		} catch (err) {
			setError(errorMessage(err, t("coach.calendar.errorSave")));
			setConfirming(false);
			setBusy(false);
		}
	};

	return (
		<Dialog
			open
			onClose={onClose}
			title={event.game ? gameTitle(event.game) : eventLabel(event)}
			maxWidth="max-w-md"
		>
			<div className="space-y-3">
				<p className="text-sm text-text-light first-letter:uppercase">{whenAndWhere(event)}</p>
				{event.notes && (
					<p className="whitespace-pre-line text-sm text-on-surface">{event.notes}</p>
				)}
				{error && <Alert>{error}</Alert>}
				<ActionList large className="-mx-3" actions={actions} />
			</div>
			{confirming && (
				<DeleteEventConfirm
					event={event}
					loadAtStake={atStake}
					loading={busy}
					onConfirm={(scope) => void remove(scope)}
					onCancel={() => setConfirming(false)}
				/>
			)}
		</Dialog>
	);
}
