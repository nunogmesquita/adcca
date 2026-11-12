import { useState } from "react";
import type { CallUpPlayer } from "@/api/coachGames";
import { Field } from "@/components/form/Field";
import { Icon } from "@/components/ui";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { t } from "@/i18n";
import { birthQuarterLabel } from "@/utils/birthQuarter";
import { positionLabel } from "@/utils/playerPosition";
import { shortName } from "@/utils/shortName";
import {
	addGuest,
	type CallUpDraft,
	calledCount,
	MIN_FOR_LIVE_GAME,
	overMax,
	toggle,
} from "../attendance/callUpDraft";
import { EmdBadge } from "./EmdBadge";
import { GuestDialog } from "./GuestDialog";

const KIT_MAX = 120;
const PLACE_MAX = 160;
const NOTES_MAX = 1000;

interface CallUpEditorProps {
	/** False below the age where positions matter. */
	readonly showPositions?: boolean;
	readonly showBirthQuarter?: boolean;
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
	showBirthQuarter = false,
	draft,
	onChange,
	searchGuests,
	recordPlayers,
}: CallUpEditorProps) {
	const [tab, setTab] = useState<"called" | "available">("called");
	const [adding, setAdding] = useState(false);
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

			<div role="tablist" className="flex gap-1 rounded-lg bg-surface-container p-1 md:hidden">
				{(["called", "available"] as const).map((v) => (
					<button
						key={v}
						type="button"
						role="tab"
						aria-selected={tab === v}
						onClick={() => setTab(v)}
						className={`min-h-11 flex-1 cursor-pointer rounded-md px-3 text-sm font-medium transition ${tab === v ? "bg-surface text-primary shadow-sm" : "text-text-light"}`}
					>
						{v === "called" ? t("coach.callUp.called") : t("coach.callUp.available")}
					</button>
				))}
			</div>

			<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
				<PlayerList
					showPositions={showPositions}
					showBirthQuarter={showBirthQuarter}
					title={t("coach.callUp.called")}
					players={called}
					emptyText={t("coach.callUp.noPlayers")}
					visible={tab === "called"}
					onToggle={(id) => onChange(toggle(draft, id))}
				/>
				<PlayerList
					showPositions={showPositions}
					showBirthQuarter={showBirthQuarter}
					title={t("coach.callUp.available")}
					players={available}
					visible={tab === "available"}
					onToggle={(id) => onChange(toggle(draft, id))}
					footer={
						<button
							type="button"
							onClick={() => setAdding(true)}
							className="mt-2 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-on-surface transition hover:bg-surface-dim"
						>
							<Icon name="person_add" size={18} />
							{t("coach.callUp.addGuest")}
						</button>
					}
				/>
			</div>

			<fieldset className="space-y-3 rounded-lg border border-border p-3">
				<legend className="px-1 text-sm font-semibold text-on-surface">
					{t("coach.callUp.meeting")}
				</legend>
				<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
					<Field
						label={t("coach.callUp.meetingTime")}
						type="time"
						value={draft.meetingTime}
						onChange={(v) => onChange({ ...draft, meetingTime: v })}
					/>
					<Field
						label={t("coach.callUp.meetingPlace")}
						value={draft.meetingPlace}
						onChange={(v) => onChange({ ...draft, meetingPlace: v })}
						maxLength={PLACE_MAX}
					/>
					<Field
						label={t("coach.callUp.max")}
						type="number"
						min="1"
						max="30"
						value={draft.maxPlayers}
						onChange={(v) => onChange({ ...draft, maxPlayers: v })}
					/>
				</div>
				<Field
					label={t("coach.callUp.kit")}
					value={draft.kit}
					onChange={(v) => onChange({ ...draft, kit: v })}
					maxLength={KIT_MAX}
					placeholder={t("coach.callUp.kitPlaceholder")}
				/>
				<label className="block">
					<span className="text-label mb-1 block text-on-surface-variant">
						{t("coach.callUp.notes")}
					</span>
					<textarea
						value={draft.notes}
						maxLength={NOTES_MAX}
						rows={3}
						onChange={(e) => onChange({ ...draft, notes: e.target.value })}
						className="form-input resize-y"
					/>
				</label>
			</fieldset>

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
	showBirthQuarter,
	title,
	players,
	visible,
	onToggle,
	emptyText,
	footer,
}: Readonly<{
	showPositions: boolean;
	showBirthQuarter: boolean;
	title: string;
	players: CallUpPlayer[];
	visible: boolean;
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
							disabled={player.injured}
							aria-label={
								player.called
									? t("coach.callUp.remove", { name: player.name })
									: t("coach.callUp.add", { name: player.name })
							}
							title={player.injured ? t("coach.callUp.injuredBlocked") : undefined}
							className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-lg border border-border bg-surface px-3 text-start transition hover:bg-surface-dim disabled:cursor-not-allowed disabled:opacity-60"
						>
							<span className="w-8 shrink-0 text-center font-display text-xl text-primary">
								{player.jerseyNumber ?? "–"}
							</span>
							<span className="min-w-0 flex-1">
								<span className="block truncate text-sm font-medium text-on-surface">
									{shortName(player.name)}
								</span>
								{showPositions && player.position && (
									<span className="block text-[11px] text-text-light">
										{positionLabel(player.position)}
									</span>
								)}
							</span>
							{showBirthQuarter && player.birthDate && (
								<span className="text-xs text-text-light">
									{birthQuarterLabel(player.birthDate)}
								</span>
							)}
							{showBirthQuarter && <EmdBadge status={player.emd} />}
							{player.guest && <Badge variant="blue">{t("coach.callUp.guest")}</Badge>}
							{player.injured && <Badge variant="red">{t("coach.attendance.injured")}</Badge>}
						</button>
					</li>
				))}
			</ul>
			{footer}
		</section>
	);
}
