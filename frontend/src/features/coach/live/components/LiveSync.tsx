import { Alert, ChoiceButton } from "@/components/ui";
import { Button } from "@/components/ui/Button";
import { Meter } from "@/components/ui/Meter";
import { t } from "@/i18n";
import { logSpan } from "../liveExport";
import type { LiveEvent } from "../liveGame";
import type { LivePlayer } from "../livePlayers";
import type { ArchivedLog, RefusedLine } from "../liveQueue";
import type { LogConflict } from "../useLiveGame";
import { describeLine } from "./LiveSidePanels";

/** How far a long send has got, once the connection is back. */
export function SendProgress({ sent, total }: Readonly<{ sent: number; total: number }>) {
	const label = t("coach.live.sending", { sent: String(sent), total: String(total) });
	return (
		<section className="space-y-2 rounded-xl border border-border bg-surface p-4">
			<p role="status" className="text-sm font-semibold text-on-surface">
				{label}
			</p>
			<Meter value={sent / total} label={label} />
			<p className="text-xs text-text-light">{t("coach.live.sendingHint")}</p>
			<Alert tone="info">{t("coach.live.sendingSession")}</Alert>
		</section>
	);
}

interface RefusedLinesProps {
	readonly refused: readonly RefusedLine[];
	readonly players: readonly LivePlayer[];
	readonly teamName: string;
	readonly opponent: string;
	readonly onDismiss: (lineId: string) => void;
}

/** Each line the server would not take and why, so nothing goes missing without a word. */
export function RefusedLines({
	refused,
	players,
	teamName,
	opponent,
	onDismiss,
}: RefusedLinesProps) {
	if (refused.length === 0) return null;
	return (
		<section
			aria-label={t("coach.live.refusedTitle")}
			className="space-y-2 rounded-xl border border-border bg-surface p-4"
		>
			<h3 className="text-sm font-semibold text-on-surface">{t("coach.live.refusedTitle")}</h3>
			<p className="text-xs text-text-light">{t("coach.live.refusedHint")}</p>
			<ul className="space-y-2">
				{refused.map(({ line, message }) => (
					<li key={line.id} className="flex items-center justify-between gap-3 text-sm">
						<span className="min-w-0">
							<span className="block text-on-surface">
								{describeLine(line, players, teamName, opponent)}
							</span>
							<span className="block text-xs text-status-danger-text">{message}</span>
						</span>
						<Button variant="outline" onClick={() => onDismiss(line.id)}>
							{t("coach.live.refusedDismiss")}
						</Button>
					</li>
				))}
			</ul>
		</section>
	);
}

interface LogConflictChoiceProps {
	readonly conflict: LogConflict;
	readonly mine: readonly LiveEvent[];
	readonly onChoose: (choice: "this" | "other") => void;
}

/** Two devices recorded the same game: a coach says which log counts. Nothing is merged. */
export function LogConflictChoice({ conflict, mine, onChoose }: LogConflictChoiceProps) {
	const { holderName, theirs } = conflict;
	return (
		<section className="mx-auto max-w-lg space-y-3 p-4">
			<Alert tone="warning">
				{t("coach.live.conflict.warning", {
					name: holderName ?? t("coach.live.conflict.someone"),
				})}
			</Alert>
			<h3 className="text-sm font-semibold text-on-surface">{t("coach.live.conflict.question")}</h3>
			<ChoiceButton
				title={t("coach.live.conflict.thisDevice")}
				description={logSpan(mine)}
				onClick={() => onChoose("this")}
			/>
			<ChoiceButton
				title={
					holderName
						? t("coach.live.conflict.otherDevice", { name: holderName })
						: t("coach.live.conflict.anotherDevice")
				}
				description={logSpan(theirs)}
				onClick={() => onChoose("other")}
			/>
			<p className="text-xs text-text-light">{t("coach.live.conflict.note")}</p>
		</section>
	);
}

interface ArchivedLogsProps {
	readonly archives: readonly ArchivedLog[];
	readonly onExport: (archive: ArchivedLog) => void;
	readonly onDelete: (id: string) => void;
}

/** Logs that lost out to the official one, kept on this device until exported or deleted. */
export function ArchivedLogs({ archives, onExport, onDelete }: ArchivedLogsProps) {
	if (archives.length === 0) return null;
	return (
		<section
			aria-label={t("coach.live.archive.title")}
			className="space-y-2 rounded-xl border border-border bg-surface p-4"
		>
			<h3 className="text-sm font-semibold text-on-surface">{t("coach.live.archive.title")}</h3>
			<ul className="space-y-2">
				{archives.map((archive) => (
					<li
						key={archive.id}
						className="flex flex-wrap items-center justify-between gap-2 text-sm"
					>
						<span className="min-w-0 text-on-surface">
							{archive.source === "this"
								? t("coach.live.archive.fromThis", { span: logSpan(archive.lines) })
								: t("coach.live.archive.fromOther", {
										name: archive.holderName ?? t("coach.live.conflict.someone"),
										span: logSpan(archive.lines),
									})}
						</span>
						<span className="flex gap-2">
							<Button variant="outline" onClick={() => onExport(archive)}>
								{t("coach.live.archive.export")}
							</Button>
							<Button variant="outline" onClick={() => onDelete(archive.id)}>
								{t("coach.live.archive.delete")}
							</Button>
						</span>
					</li>
				))}
			</ul>
		</section>
	);
}
