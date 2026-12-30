import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
	deleteAlbum,
	deleteGalleryItem,
	fetchAlbum,
	fetchGalleryTeams,
	fetchNoImageConsent,
	type GalleryItem,
	setAlbumCover,
	updateAlbum,
	uploadGalleryItem,
} from "@/api/gallery";
import {
	ActionMenu,
	Alert,
	BackLink,
	Badge,
	Button,
	ConfirmDialog,
	Icon,
	Panel,
	showSuccess,
} from "@/components/ui";
import { FormDialog } from "@/components/ui/FormDialog";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { useAction } from "@/hooks/useAction";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { albumCounts } from "./components/AlbumCard";
import { AlbumFields, type AlbumFieldsValue, albumFieldsValid } from "./components/AlbumFields";
import { AlbumMedia } from "./components/AlbumMedia";
import { MediaUploadDialog } from "./components/MediaUploadDialog";

interface AlbumPageProps {
	readonly teamId: string;
}

/** One album for the team's staff: its photos and videos, adding more, the cover, edits and deletes. */
export function AlbumPage({ teamId }: AlbumPageProps) {
	const { albumId = "" } = useParams<{ albumId: string }>();
	const navigate = useNavigate();
	const detail = useAsync(() => fetchAlbum(teamId, albumId), [teamId, albumId]);
	const teams = useAsync(() => fetchGalleryTeams(teamId), [teamId]);
	const noImageConsent = useAsync(() => fetchNoImageConsent(teamId), [teamId]);
	const [adding, setAdding] = useState(false);
	// Another coach's team or a past season: the album shows, nothing in it changes.
	const readOnly = useReadOnly();
	const [editing, setEditing] = useState<AlbumFieldsValue | null>(null);
	const removal = useAction();
	const [deletingAlbum, setDeletingAlbum] = useState(false);
	const [deletingItem, setDeletingItem] = useState<GalleryItem | null>(null);

	const back = (
		<BackLink onClick={() => navigate("..", { relative: "path" })}>{t("gallery.back")}</BackLink>
	);
	if (detail.status !== "ready") {
		return (
			<div className="space-y-4">
				{back}
				<Panel title={t("gallery.title")} status={detail.status} onRetry={detail.reload} />
			</div>
		);
	}
	const { album, items } = detail.data;

	async function saveEdit() {
		if (!editing) return;
		await updateAlbum(teamId, albumId, editing);
		setEditing(null);
		detail.reload();
	}

	async function removeAlbum() {
		const removed = await removal.run(() => deleteAlbum(teamId, albumId));
		if (removed) {
			showSuccess(t("gallery.album.deleted"));
			navigate("..", { relative: "path" });
		} else setDeletingAlbum(false);
	}

	async function removeItem() {
		if (!deletingItem) return;
		if (await removal.run(() => deleteGalleryItem(teamId, albumId, deletingItem.id))) {
			detail.reload();
		}
		setDeletingItem(null);
	}

	async function makeCover(item: GalleryItem) {
		await setAlbumCover(teamId, albumId, item.id);
		showSuccess(t("gallery.album.coverSet"));
		detail.reload();
	}

	return (
		<div className="space-y-4">
			{back}
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div className="space-y-1">
					<h2 className="text-2xl font-bold text-on-surface">{album.title}</h2>
					<p className="text-sm text-text-light">
						{formatDate(album.takenOn)} · {albumCounts(album.photoCount, album.videoCount)}
						{album.createdByName
							? ` · ${t("gallery.album.by", { name: album.createdByName })}`
							: ""}
					</p>
					{album.teams.length > 1 && (
						<div className="flex flex-wrap gap-1.5">
							{album.teams.map((team) => (
								<Badge key={team.id} variant="navy">
									{team.name}
								</Badge>
							))}
						</div>
					)}
				</div>
				{!readOnly && (
					<div className="flex items-center gap-2">
						<Button onClick={() => setAdding(true)}>
							<Icon name="add" />
							{t("gallery.album.add")}
						</Button>
						<ActionMenu
							label={t("gallery.album.actions")}
							actions={[
								{
									key: "edit",
									label: t("gallery.album.edit"),
									onSelect: () =>
										setEditing({
											title: album.title,
											takenOn: album.takenOn,
											teamIds: album.teams.map((team) => team.id),
										}),
								},
								{
									key: "delete",
									label: t("gallery.album.delete"),
									variant: "danger",
									onSelect: () => setDeletingAlbum(true),
								},
							]}
						/>
					</div>
				)}
			</div>

			{removal.error && <Alert>{removal.error}</Alert>}
			<AlbumMedia
				title={album.title}
				items={items}
				actions={
					readOnly
						? undefined
						: (item) => [
								...(item.kind === "PHOTO" && !item.cover
									? [
											{
												key: "cover",
												label: t("gallery.album.makeCover"),
												onSelect: () => void makeCover(item),
											},
										]
									: []),
								{
									key: "delete",
									label: t("gallery.album.deleteItem"),
									variant: "danger" as const,
									onSelect: () => setDeletingItem(item),
								},
							]
				}
			/>

			{adding && (
				<MediaUploadDialog
					albumId={albumId}
					onClose={() => setAdding(false)}
					send={(id, prepared, onProgress, signal) =>
						uploadGalleryItem(teamId, id, prepared, onProgress, signal).then(() => undefined)
					}
					noImageConsent={noImageConsent.data ?? []}
					onUploaded={() => detail.reload()}
				/>
			)}

			{editing && (
				<FormDialog
					title={t("gallery.album.edit")}
					maxWidth="max-w-xl"
					submitDisabled={!albumFieldsValid(editing)}
					onSubmit={saveEdit}
					onClose={() => setEditing(null)}
				>
					<AlbumFields value={editing} onChange={setEditing} teams={teams.data ?? album.teams} />
				</FormDialog>
			)}

			<ConfirmDialog
				open={deletingAlbum}
				title={t("gallery.album.deleteTitle")}
				message={t("gallery.album.deleteMessage", { title: album.title })}
				confirmLabel={t("gallery.album.delete")}
				loading={removal.busy}
				onConfirm={removeAlbum}
				onCancel={() => setDeletingAlbum(false)}
			/>
			<ConfirmDialog
				open={deletingItem !== null}
				title={t("gallery.album.deleteItemTitle")}
				message={t("gallery.album.deleteItemMessage")}
				confirmLabel={t("gallery.album.deleteItem")}
				loading={removal.busy}
				onConfirm={removeItem}
				onCancel={() => setDeletingItem(null)}
			/>
		</div>
	);
}
