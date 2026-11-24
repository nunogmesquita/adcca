import { useState } from "react";
import type { GalleryTeamRef } from "@/api/gallery";
import { FileDrop } from "@/components/form";
import {
	Alert,
	Button,
	Dialog,
	DialogFooter,
	Icon,
	NoImageConsentNotice,
	type NoImageConsentPerson,
} from "@/components/ui";
import { t } from "@/i18n";
import type { PreparedMedia } from "@/utils/media/prepareMedia";
import { MAX_FILES_PER_BATCH, type UploadEntry, useUploadQueue } from "../useUploadQueue";
import { AlbumFields, type AlbumFieldsValue, albumFieldsValid } from "./AlbumFields";

interface MediaUploadDialogProps {
	readonly open: boolean;
	readonly onClose: () => void;
	/** Adds to this album; without it the dialog first creates one from the album fields. */
	readonly albumId?: string;
	readonly newAlbum?: {
		readonly initial: AlbumFieldsValue;
		readonly teams: readonly GalleryTeamRef[];
		readonly create: (value: AlbumFieldsValue) => Promise<string>;
	};
	readonly send: (
		albumId: string,
		prepared: PreparedMedia,
		onProgress: (fraction: number) => void,
		signal: AbortSignal,
	) => Promise<void>;
	/** Called once every file is done or the dialog closes with some sent, to show them. */
	readonly onUploaded: (albumId: string) => void;
	/** Players who must not appear in the photos (no image authorisation). */
	readonly noImageConsent?: readonly NoImageConsentPerson[];
}

function statusText(entry: UploadEntry): string {
	switch (entry.status) {
		case "waiting":
			return t("gallery.upload.waiting");
		case "preparing":
			return t("gallery.upload.preparing");
		case "sending":
			return `${Math.round(entry.progress * 100)}%`;
		case "done":
			return t("gallery.upload.done");
		case "failed":
			return entry.error ?? t("gallery.upload.problem.failed");
	}
}

const barColor: Record<UploadEntry["status"], string> = {
	waiting: "bg-primary",
	preparing: "bg-primary",
	sending: "bg-primary",
	done: "bg-status-success-text",
	failed: "bg-status-danger-text",
};

/**
 * Sends photos and videos to an album, creating it first when needed. Each file shows its progress
 * and any problem with a "Tentar de novo"; closing while files are still going asks first.
 */
export function MediaUploadDialog({
	open,
	onClose,
	albumId,
	newAlbum,
	send,
	onUploaded,
	noImageConsent,
}: MediaUploadDialogProps) {
	const [fields, setFields] = useState<AlbumFieldsValue | null>(newAlbum?.initial ?? null);
	const [target, setTarget] = useState<string | null>(albumId ?? null);
	const [error, setError] = useState<string | null>(null);
	const [overflow, setOverflow] = useState(0);
	const [creating, setCreating] = useState(false);
	const queue = useUploadQueue((prepared, onProgress, signal) =>
		send(target as string, prepared, onProgress, signal),
	);

	const finished = queue.started && !queue.busy;
	const canStart =
		queue.entries.length > 0 &&
		!queue.started &&
		(target !== null || (fields !== null && albumFieldsValid(fields)));

	async function start() {
		setError(null);
		if (!target && fields && newAlbum) {
			setCreating(true);
			try {
				setTarget(await newAlbum.create(fields));
			} catch {
				setError(t("gallery.album.saveError"));
				setCreating(false);
				return;
			}
			setCreating(false);
		}
		queue.start();
	}

	function close() {
		if (queue.busy && !window.confirm(t("gallery.upload.leaveConfirm"))) return;
		if (queue.busy) queue.cancel();
		if (target && queue.done > 0) onUploaded(target);
		queue.reset();
		setTarget(albumId ?? null);
		setFields(newAlbum?.initial ?? null);
		setOverflow(0);
		onClose();
	}

	return (
		<Dialog
			open={open}
			onClose={close}
			title={t(albumId ? "gallery.upload.addTitle" : "gallery.upload.newTitle")}
			maxWidth="max-w-xl"
		>
			<div className="space-y-4">
				<NoImageConsentNotice people={noImageConsent ?? []} />
				{newAlbum && fields && !target && (
					<AlbumFields value={fields} onChange={setFields} teams={newAlbum.teams} />
				)}
				{!queue.started && (
					<FileDrop
						label={t("gallery.upload.pick")}
						kind="media"
						multiple
						onFiles={(files) => setOverflow(queue.add(files))}
						buttonLabel={t("gallery.upload.pick")}
						hint={t("gallery.upload.hint", { max: MAX_FILES_PER_BATCH })}
						error={
							overflow > 0
								? t("gallery.upload.overflow", { count: overflow, max: MAX_FILES_PER_BATCH })
								: null
						}
					/>
				)}
				{queue.entries.length > 0 && (
					<div>
						<p className="text-xs font-semibold text-on-surface-variant" aria-live="polite">
							{t("gallery.upload.summary", {
								count: queue.entries.length,
								done: queue.done,
								failed: queue.failed,
							})}
						</p>
						<ul className="mt-1 max-h-64 divide-y divide-border overflow-y-auto rounded-lg border border-border">
							{queue.entries.map((entry) => (
								<li key={entry.id} className="flex items-center gap-3 px-3 py-2">
									<Icon
										name={entry.file.type.startsWith("video/") ? "movie" : "image"}
										className="shrink-0 text-text-light"
									/>
									<div className="min-w-0 flex-1">
										<div className="flex justify-between gap-2 text-sm">
											<span className="truncate">{entry.file.name}</span>
											<span
												className={`shrink-0 text-xs font-semibold ${entry.status === "failed" ? "text-status-danger-text" : "text-text-light"}`}
											>
												{statusText(entry)}
											</span>
										</div>
										<div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-container">
											<div
												className={`h-full ${barColor[entry.status]} transition-[width]`}
												style={{
													width: `${Math.round((entry.status === "done" ? 1 : entry.progress) * 100)}%`,
												}}
											/>
										</div>
									</div>
									{entry.status === "failed" && (
										<Button size="sm" variant="outline" onClick={() => queue.retry(entry.id)}>
											{t("gallery.upload.retry")}
										</Button>
									)}
									{entry.status === "waiting" && !queue.started && (
										<button
											type="button"
											onClick={() => queue.remove(entry.id)}
											className="shrink-0 cursor-pointer rounded p-1 text-text-light hover:text-status-danger-text"
											aria-label={t("gallery.upload.removeFile", { name: entry.file.name })}
										>
											<Icon name="close" size={18} />
										</button>
									)}
								</li>
							))}
						</ul>
					</div>
				)}
				{queue.busy && <Alert tone="warning">{t("gallery.upload.stayHere")}</Alert>}
				{error && <Alert tone="danger">{error}</Alert>}
			</div>
			<DialogFooter>
				<Button variant="outline" onClick={close}>
					{t(
						queue.busy
							? "gallery.upload.stop"
							: finished
								? "gallery.upload.close"
								: "common.cancel",
					)}
				</Button>
				{!queue.started && (
					<Button onClick={start} disabled={!canStart} loading={creating}>
						{t("gallery.upload.send", { count: queue.entries.length })}
					</Button>
				)}
				{finished && <Button onClick={close}>{t("gallery.upload.seeAlbum")}</Button>}
			</DialogFooter>
		</Dialog>
	);
}
