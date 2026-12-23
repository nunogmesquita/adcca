import { useEffect, useState } from "react";
import type { TeamEvent } from "@/api/coachCalendar";
import {
	deleteWarmupOverride,
	fetchWarmup,
	fetchWarmupSources,
	importWarmup,
	saveWarmup,
	type Warmup,
	type WarmupContent,
	type WarmupTrack,
} from "@/api/coachWarmup";
import { Alert, Button, LoadingState, showSuccess } from "@/components/ui";
import { CreateButton } from "@/components/ui/CreateButton";
import { TrackTimeline } from "@/components/ui/TrackTimeline";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { todayIso, toIsoDate } from "@/utils/dateUtils";
import { seasonOfDate } from "@/utils/seasonBounds";
import { moveBlock, removeBlock, setBlock, TRACKS } from "../plan/warmup";
import { warmupChoice } from "../print/planSheets";
import { useTeamContext } from "../teams/TeamContext";
import { A4ExportDialog } from "./A4ExportDialog";
import { ImportFromTeamDialog } from "./ImportFromTeamDialog";
import { WarmupBlockDialog } from "./WarmupBlockDialog";

interface WarmupEditorProps {
	readonly teamId: string;
	/** One game's warm-up instead of the team's. */
	readonly eventId?: string;
	/** The game it is for, on the export. */
	readonly game?: TeamEvent;
}

type Open = { track: WarmupTrack; index: number | null };

/** The season of the game, or of today, read on the local calendar (a UTC instant can be a day early). */
function seasonOf(startsAt?: string): string {
	return seasonOfDate(startsAt ? toIsoDate(new Date(startsAt)) : todayIso());
}

/** The warm-up as two parallel timelines, block by block. */
export function WarmupEditor({ teamId, eventId, game }: WarmupEditorProps) {
	const readOnly = useReadOnly();
	const { teamName } = useTeamContext();
	const [exporting, setExporting] = useState(false);
	const [importing, setImporting] = useState(false);
	const [saved, setSaved] = useState<Warmup | null>(null);
	const [content, setContent] = useState<WarmupContent | null>(null);
	const [open, setOpen] = useState<Open | null>(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let cancelled = false;
		setSaved(null);
		fetchWarmup(teamId, eventId)
			.then((warmup) => {
				if (cancelled) return;
				setSaved(warmup);
				setContent(warmup.content);
			})
			.catch((err) => {
				if (!cancelled) setError(err instanceof Error ? err.message : t("coach.warmup.errorLoad"));
			});
		return () => {
			cancelled = true;
		};
	}, [teamId, eventId]);

	if (!saved || !content) {
		return error ? <Alert>{error}</Alert> : <LoadingState />;
	}

	const dirty = !saved.exists || JSON.stringify(content) !== JSON.stringify(saved.content);

	const run = async (action: () => Promise<Warmup>) => {
		setBusy(true);
		setError(null);
		try {
			const next = await action();
			setSaved(next);
			setContent(next.content);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.warmup.errorSave"));
		} finally {
			setBusy(false);
		}
	};

	const block = open && open.index !== null ? content[open.track][open.index] : null;
	const close = () => setOpen(null);

	return (
		<div className="space-y-4">
			{eventId && (
				<Alert
					tone="info"
					action={
						saved.override && !readOnly ? (
							<Button
								variant="outline"
								disabled={busy}
								onClick={() =>
									run(async () => {
										await deleteWarmupOverride(teamId, eventId);
										return fetchWarmup(teamId, eventId);
									})
								}
							>
								{t("coach.warmup.useTeam")}
							</Button>
						) : undefined
					}
				>
					{saved.override ? t("coach.warmup.ownVersion") : t("coach.warmup.gameHint")}
				</Alert>
			)}
			{!eventId && !saved.exists && <Alert tone="info">{t("coach.warmup.suggested")}</Alert>}
			{error && <Alert>{error}</Alert>}
			<div className="flex flex-wrap justify-end gap-2">
				<Button variant="outline" onClick={() => setExporting(true)}>
					{t("coach.print.open")}
				</Button>
				{!readOnly && (
					<>
						{!eventId && (
							<Button variant="outline" onClick={() => setImporting(true)}>
								{t("coach.importTeam.open")}
							</Button>
						)}
						<CreateButton
							inSection
							label={t("coach.warmup.addBlock")}
							onClick={() => setOpen({ track: "field", index: null })}
						/>
						<Button
							disabled={busy || !dirty}
							onClick={() => run(() => saveWarmup(teamId, content, saved.version, eventId))}
						>
							{t("common.save")}
						</Button>
					</>
				)}
			</div>
			<div className="border border-border bg-surface p-3.5">
				<TrackTimeline
					label={t("coach.warmup.timeline")}
					tracks={TRACKS.map((track) => ({
						key: track,
						title: t(`coach.warmup.${track}`),
						blocks: content[track].map((b) => ({ ...b, highlighted: b.joined })),
					}))}
					onSelect={
						readOnly ? undefined : (track, index) => setOpen({ track: track as WarmupTrack, index })
					}
				/>
			</div>
			{exporting && (
				<A4ExportDialog
					onClose={() => setExporting(false)}
					sheets={[warmupChoice(teamName, seasonOf(game?.startsAt), () => content, game)]}
				/>
			)}
			{importing && (
				<ImportFromTeamDialog
					loadSources={() => fetchWarmupSources(teamId)}
					hint={t("coach.warmup.importHint")}
					replaces={saved.exists ? t("coach.warmup.importReplaces") : undefined}
					unsaved={saved.exists && dirty}
					onImport={async (source) => {
						const next = await importWarmup(teamId, source.teamId);
						setSaved(next);
						setContent(next.content);
						setImporting(false);
						showSuccess(t("coach.importTeam.done", { team: source.teamName }));
					}}
					onClose={() => setImporting(false)}
				/>
			)}
			{open && (
				<WarmupBlockDialog
					key={`${open.track}-${open.index}`}
					block={block ?? null}
					track={open.track}
					onClose={close}
					onSave={(track, next) => {
						setContent(setBlock(content, track, open.index, next));
						close();
					}}
					onMove={
						open.index === null
							? undefined
							: (direction) => {
									setContent(moveBlock(content, open.track, open.index as number, direction));
									close();
								}
					}
					onDelete={
						open.index === null
							? undefined
							: () => {
									setContent(removeBlock(content, open.track, open.index as number));
									close();
								}
					}
				/>
			)}
		</div>
	);
}
