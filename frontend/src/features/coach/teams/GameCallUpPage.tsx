import { useCallback, useEffect, useState } from "react";
import { fetchGuestCandidates } from "@/api/coachAttendance";
import { type CallUp, fetchCallUp, saveCallUp } from "@/api/coachGames";
import { TextAreaField, WhatsAppIcon } from "@/components/form";
import {
	Alert,
	Button,
	buttonClasses,
	Dialog,
	DialogFooter,
	ICONS,
	Icon,
	LoadingState,
} from "@/components/ui";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { useOnline } from "@/hooks/useOnline";
import { t } from "@/i18n";
import { shortName } from "@/utils/shortName";
import { type CallUpDraft, copyFrom, isDirty, toDraft, toInput } from "../attendance/callUpDraft";
import { callUpMessage, canSendCallUp } from "../attendance/callUpMessage";
import { canSharePdf, saveCallUpAndOpen, shareCallUp } from "../attendance/shareCallUp";
import { lisbonInstant, lisbonParts } from "../calendar/calendarDates";
import { CallUpEditor } from "../components/CallUpEditor";
import { printPdf } from "../print/a4Output";
import { callUpPdf } from "../print/callUpSheet";
import { useGame } from "./GameContext";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

const clock = (instant: string) => lisbonParts(instant).time;

/** The call-up of a game: pick the squad, save, print, send to the team's WhatsApp group. */
export function GameCallUpPage() {
	const { teamId, teamName } = useTeamContext();
	const features = useTeamFeatures();
	const { event, sameDayGames = [] } = useGame();
	const readOnly = useReadOnly();
	const [copying, setCopying] = useState(false);
	const [callUp, setCallUp] = useState<CallUp | null>(null);
	const [saved, setSaved] = useState<CallUpDraft | null>(null);
	const [draft, setDraft] = useState<CallUpDraft | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [saving, setSaving] = useState(false);
	const online = useOnline();
	const [sending, setSending] = useState(false);
	const [message, setMessage] = useState("");
	// Made when the dialog opens: a phone only shares a file that is ready when the button is tapped.
	const [pdf, setPdf] = useState<File | null>(null);
	const [sendError, setSendError] = useState<string | null>(null);
	const [sent, setSent] = useState<"copied" | "notCopied" | null>(null);
	const [printing, setPrinting] = useState(false);
	const [justSaved, setJustSaved] = useState(false);

	useEffect(() => {
		let cancelled = false;
		setLoading(true);
		setError(null);
		fetchCallUp(teamId, event.id)
			.then((loaded) => {
				if (cancelled) return;
				const initial = toDraft(loaded, clock);
				setCallUp(loaded);
				setSaved(initial);
				setDraft(initial);
			})
			.catch((err) => {
				if (!cancelled) setError(err instanceof Error ? err.message : t("coach.callUp.errorLoad"));
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, [teamId, event.id]);

	const searchGuests = useCallback(
		(query: string) => fetchGuestCandidates(teamId, query),
		[teamId],
	);

	if (loading) return <LoadingState />;
	if (!callUp || !draft || !saved) return <Alert>{error ?? t("coach.callUp.errorLoad")}</Alert>;

	const dirty = isDirty(draft, saved);
	const gameDay = lisbonParts(event.startsAt).date;

	const save = async () => {
		setSaving(true);
		setError(null);
		try {
			const next = await saveCallUp(
				teamId,
				event.id,
				toInput(draft, callUp.version, (time) => lisbonInstant(gameDay, time)),
			);
			const nextDraft = toDraft(next, clock);
			setCallUp(next);
			setSaved(nextDraft);
			setDraft(nextDraft);
			setJustSaved(true);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.callUp.errorSave"));
		} finally {
			setSaving(false);
		}
	};

	const print = async () => {
		setPrinting(true);
		setError(null);
		try {
			printPdf(await callUpPdf({ teamName, event, callUp }));
		} catch {
			setError(t("coach.print.error"));
		} finally {
			setPrinting(false);
		}
	};

	const openSend = async () => {
		setMessage(callUpMessage(teamName, event));
		setPdf(null);
		setSendError(null);
		setSent(null);
		setSending(true);
		try {
			setPdf(await callUpPdf({ teamName, event, callUp }));
		} catch {
			setSendError(t("coach.print.error"));
		}
	};

	const groupLink = callUp.whatsappGroupLink ?? null;
	const shares = canSharePdf();
	const send = async () => {
		if (!pdf) return;
		setSendError(null);
		try {
			if (shares) {
				if (await shareCallUp(pdf, message)) setSending(false);
			} else {
				setSent((await saveCallUpAndOpen(pdf, message, groupLink)) ? "copied" : "notCopied");
			}
		} catch {
			setSendError(t("coach.callUp.errorShare"));
		}
	};
	const called = callUp.players.filter((p) => p.called);
	const injured = called.filter((p) => p.injured).map((p) => shortName(p.name));

	let status = "";
	if (dirty) status = t("coach.callUp.unsaved");
	else if (justSaved) status = t("coach.callUp.saved");

	return (
		<div className="space-y-5">
			{error && <Alert>{error}</Alert>}
			{sameDayGames.length > 0 && !readOnly && (
				<div className="flex flex-wrap items-center gap-2 text-sm">
					<span className="text-text-light">{t("coach.callUp.copyFrom")}</span>
					{sameDayGames.map((other) => (
						<Button
							key={other.id}
							variant="outline"
							size="sm"
							disabled={copying}
							onClick={async () => {
								setCopying(true);
								setError(null);
								try {
									setDraft(copyFrom(draft, await fetchCallUp(teamId, other.id)));
									setJustSaved(false);
								} catch (err) {
									setError(err instanceof Error ? err.message : t("coach.callUp.errorLoad"));
								} finally {
									setCopying(false);
								}
							}}
						>
							{t("coach.callUp.copyGame", {
								time: clock(other.startsAt),
								opponent: other.game?.opponent ?? "",
							})}
						</Button>
					))}
				</div>
			)}
			<CallUpEditor
				showPositions={features.showPositions}
				draft={draft}
				recordPlayers={event.game?.recordPlayers ?? true}
				searchGuests={searchGuests}
				onChange={(next) => {
					setJustSaved(false);
					setDraft(next);
				}}
			/>

			<div
				data-bottom-bar
				className="sticky bottom-16 z-10 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur md:bottom-0"
			>
				<p role="status" className="text-sm text-text-light">
					{status}
				</p>
				<div className="flex gap-2">
					{!readOnly && canSendCallUp(event) && (
						<Button
							variant="outline"
							size="icon"
							onClick={() => void openSend()}
							disabled={dirty || called.length === 0 || !online}
							aria-label={t("coach.callUp.send")}
							title={t("coach.callUp.send")}
						>
							<span className="text-[#128C7E]">
								<WhatsAppIcon />
							</span>
						</Button>
					)}
					<Button
						variant="outline"
						onClick={print}
						loading={printing}
						loadingText={t("coach.print.making")}
						disabled={dirty}
					>
						{t("coach.callUp.print")}
					</Button>
					{!readOnly && (
						<Button
							onClick={save}
							loading={saving}
							loadingText={t("common.saving")}
							disabled={saving || !dirty}
						>
							{t("coach.callUp.save")}
						</Button>
					)}
				</div>
			</div>

			<Dialog
				open={sending}
				onClose={() => setSending(false)}
				title={t("coach.callUp.sendTitle")}
				description={
					shares ? t("coach.callUp.sendShare", { team: teamName }) : t("coach.callUp.sendDownload")
				}
			>
				<div className="space-y-3">
					{sendError && <Alert>{sendError}</Alert>}
					{injured.length > 0 && (
						<Alert tone="warning">
							{t("coach.callUp.sendInjured", { names: injured.join(", ") })}
						</Alert>
					)}
					{!groupLink && (
						<Alert tone="warning">{t("coach.callUp.sendNoGroup", { team: teamName })}</Alert>
					)}
					<TextAreaField
						label={t("coach.callUp.sendMessage")}
						value={message}
						onChange={setMessage}
						rows={10}
					/>
					{(pdf || !sendError) && (
						<p className="flex items-center gap-2 border border-border px-3 py-2.5 text-sm text-on-surface">
							<Icon name={ICONS.document} size={20} className="text-primary" />
							<span className="min-w-0 break-words">{pdf?.name ?? t("coach.print.making")}</span>
						</p>
					)}
					{sent && (
						<Alert tone={sent === "copied" ? "success" : "warning"}>
							{t(sent === "copied" ? "coach.callUp.sendDone" : "coach.callUp.sendNotCopied")}
						</Alert>
					)}
				</div>
				<DialogFooter>
					{/* Takes the focus on opening: in the message, a phone would bring up its keyboard. */}
					<Button variant="outline" onClick={() => setSending(false)} autoFocus>
						{sent ? t("common.close") : t("common.cancel")}
					</Button>
					{shares && groupLink && (
						<a
							href={groupLink}
							target="_blank"
							rel="noopener noreferrer"
							className={buttonClasses("outline")}
						>
							{t("coach.callUp.openGroup")}
						</a>
					)}
					<Button
						onClick={() => void send()}
						disabled={!pdf}
						className="bg-[#128C7E]! hover:bg-[#0e7064]!"
					>
						<WhatsAppIcon />
						{shares
							? t("coach.callUp.share")
							: t(groupLink ? "coach.callUp.copyDownloadOpen" : "coach.callUp.copyDownload")}
					</Button>
				</DialogFooter>
			</Dialog>
		</div>
	);
}
