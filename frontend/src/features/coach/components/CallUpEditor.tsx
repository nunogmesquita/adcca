import { useState } from "react";
import type { CallUpPlayer } from "@/api/coachGames";
import { Icon } from "@/components/ui";
import { Alert } from "@/components/ui/Alert";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { initials } from "@/utils/initials";
import { positionLabel } from "@/utils/playerPosition";
import { shortName } from "@/utils/shortName";
import {
	addGuest,
	type CallUpDraft,
	callAll,
	calledCount,
	MIN_FOR_LIVE_GAME,
	overMax,
	toggle,
} from "../attendance/callUpDraft";
import { GuestDialog } from "./GuestDialog";
import { PaperworkBadges } from "./PaperworkBadges";

interface CallUpEditorProps {
	/** False below the age where positions matter. */
	readonly showPositions?: boolean;
	readonly draft: CallUpDraft;
	readonly onChange: (draft: CallUpDraft) => void;
	/** Club athletes who could join this game as guests, matching the typed name. */
	readonly searchGuests: (
		query: string,
	) => Promise<{ athleteId: string; name: string; birthYear: number }[]>;
	/** Whether the live game will tie events to players: then at least five must be called. */
	readonly recordPlayers: boolean;
}

/** Two lists, called up and available: tap an athlete to move them. A tab per list on a phone. */
export function CallUpEditor({
	showPositions = true,
	draft,
	onChange,
	searchGuests,
	recordPlayers,
}: CallUpEditorProps) {
	const [tab, setTab] = useState<"called" | "available">("called");
	const [adding, setAdding] = useState(false);
	// Another coach's team or a past season: the lists show, nothing moves.
	const readOnly = useReadOnly();
	const called = draft.players.filter((p) => p.called);
	const available = draft.players.filter((p) => !p.called);
	const count = calledCount(draft);
	const max = draft.maxPlayers;

	return (
		<div className="space-y-4">
			<p className="text-sm font-medium text-on-surface" role="status">
				{t("coach.callUp.counter", { count: String(count), max })}
			</p>
			{overMax(draft) && <Alert tone="warning">{t("coach.callUp.overMax", { max })}</Alert>}
			{recordPlayers && count > 0 && count < MIN_FOR_LIVE_GAME && (
				<Alert tone="info">{t("coach.callUp.tooFew")}</Alert>
			)}

			<SegmentedControl
				className="md:hidden"
				legend={t("coach.callUp.title")}
				name="call-up-list"
				options={[
					{ value: "called", label: t("coach.callUp.called") },
					{ value: "available", label: t("coach.callUp.available") },
				]}
				value={tab}
				onChange={setTab}
			/>

			<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
				<PlayerList
					showPositions={showPositions}
					title={t("coach.callUp.called")}
					players={called}
					emptyText={t("coach.callUp.noPlayers")}
					visible={tab === "called"}
					readOnly={readOnly}
					onToggle={(id) => onChange(toggle(draft, id))}
				/>
				<PlayerList
					showPositions={showPositions}
					title={t("coach.callUp.available")}
					players={available}
					visible={tab === "available"}
					readOnly={readOnly}
					onToggle={(id) => onChange(toggle(draft, id))}
					footer={
						!readOnly && (
							<div className="mt-2 flex flex-wrap gap-2">
								{available.some((p) => !p.injured) && (
									<Button onClick={() => onChange(callAll(draft))} variant="outline">
										<Icon name="done_all" size={18} />
										{t("coach.callUp.selectAll")}
									</Button>
								)}
								<Button onClick={() => setAdding(true)} variant="outline">
									<Icon name="person_add" size={18} />
									{t("coach.callUp.addGuest")}
								</Button>
							</div>
						)
					}
				/>
			</div>

			{adding && (
				<GuestDialog
					search={searchGuests}
					allowTrial={false}
					onAddGuest={(guest) => onChange(addGuest(draft, guest))}
					onAddTrial={() => undefined}
					onClose={() => setAdding(false)}
				/>
			)}
		</div>
	);
}

function PlayerList({
	showPositions,
	title,
	players,
	visible,
	readOnly = false,
	onToggle,
	emptyText,
	footer,
}: Readonly<{
	showPositions: boolean;
	title: string;
	players: CallUpPlayer[];
	visible: boolean;
	readOnly?: boolean;
	onToggle: (athleteId: string) => void;
	emptyText?: string;
	footer?: React.ReactNode;
}>) {
	return (
		<section aria-label={title} className={`${visible ? "block" : "hidden"} md:block`}>
			<h3 className="mb-2 hidden text-sm font-semibold text-text-light md:block">
				{title} ({players.length})
			</h3>
			{players.length === 0 && emptyText && <p className="text-sm text-text-light">{emptyText}</p>}
			<ul className="space-y-1.5">
				{players.map((player) => (
					<li key={player.athleteId}>
						<button
							type="button"
							onClick={() => onToggle(player.athleteId)}
							disabled={player.injured || readOnly}
							aria-label={
								player.called
									? t("coach.callUp.remove", { name: player.name })
									: t("coach.callUp.add", { name: player.name })
							}
							title={player.injured ? t("coach.callUp.injuredBlocked") : undefined}
							className={`flex min-h-12 w-full items-center gap-3 border border-border bg-surface px-3 text-start transition ${
								readOnly
									? "cursor-default"
									: "cursor-pointer hover:bg-surface-dim disabled:cursor-not-allowed disabled:opacity-60"
							}`}
						>
							<span className="w-8 shrink-0 text-center font-display text-xl text-primary">
								{player.jerseyNumber ?? "–"}
							</span>
							<Avatar initial={initials(player.name)} photoUrl={player.photoUrl} alt="" size="sm" />
							{/* The badges go under the name when both do not fit, so the name always reads. */}
							<span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 py-1.5">
								<span className="min-w-24 flex-1">
									<span className="block truncate text-sm font-medium text-on-surface">
										{shortName(player.name)}
									</span>
									{showPositions && player.position && (
										<span className="block text-[11px] text-text-light">
											{positionLabel(player.position)}
										</span>
									)}
								</span>
								<span className="flex flex-wrap gap-1.5 empty:hidden">
									<PaperworkBadges emd={player.emd} modelo2={player.modelo2} />
									{player.guest && <Badge variant="blue">{t("coach.callUp.guest")}</Badge>}
									{player.injured && <Badge variant="red">{t("coach.attendance.injured")}</Badge>}
								</span>
							</span>
						</button>
					</li>
				))}
			</ul>
			{footer}
		</section>
	);
}
