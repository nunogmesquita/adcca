import { useState } from "react";
import { useNavigate } from "react-router";
import {
	createAlbum,
	fetchAlbums,
	fetchGalleryTeams,
	fetchNoImageConsent,
	uploadGalleryItem,
} from "@/api/gallery";
import { CreateButton, EmptyState, Panel } from "@/components/ui";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { AlbumCard } from "./components/AlbumCard";
import { MediaUploadDialog } from "./components/MediaUploadDialog";

interface GalleryPageProps {
	readonly teamId: string;
	/** Off where the page already has its own title, as the admin's does. */
	readonly titled?: boolean;
}

const today = () => new Date().toISOString().slice(0, 10);

/**
 * A team's gallery for its staff, the same in the coach's team tab and the admin's page: the
 * albums, newest first, and "Novo álbum" to create one and send its photos and videos.
 */
export function GalleryPage({ teamId, titled = true }: GalleryPageProps) {
	const navigate = useNavigate();
	const albums = useAsync(() => fetchAlbums(teamId), [teamId]);
	const teams = useAsync(() => fetchGalleryTeams(teamId), [teamId]);
	const noImageConsent = useAsync(() => fetchNoImageConsent(teamId), [teamId]);
	const [creating, setCreating] = useState(false);
	const readOnly = useReadOnly();

	return (
		<section className="space-y-4">
			{titled && (
				<div className="flex items-end justify-between gap-3">
					<div className="min-w-0">
						<h2 className="text-xl font-bold text-on-surface">{t("gallery.title")}</h2>
						<p className="text-sm text-on-surface-variant">{t("gallery.subtitle")}</p>
					</div>
					{!readOnly && (
						<CreateButton label={t("gallery.newAlbum")} onClick={() => setCreating(true)} />
					)}
				</div>
			)}
			{!titled && !readOnly && (
				<div className="flex justify-end">
					<CreateButton label={t("gallery.newAlbum")} onClick={() => setCreating(true)} />
				</div>
			)}

			{albums.status !== "ready" ? (
				<Panel title={t("gallery.title")} status={albums.status} onRetry={albums.reload} />
			) : albums.data.length === 0 ? (
				<EmptyState message={t("gallery.empty")} variant="card" />
			) : (
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
					{albums.data.map((album) => (
						<AlbumCard
							key={album.id}
							to={album.id}
							title={album.title}
							takenOn={album.takenOn}
							photoCount={album.photoCount}
							videoCount={album.videoCount}
							coverUrl={album.coverUrl}
							sharedWith={album.teams.filter((team) => team.id !== teamId).map((team) => team.name)}
						/>
					))}
				</div>
			)}

			{creating && (
				<MediaUploadDialog
					open
					onClose={() => setCreating(false)}
					newAlbum={{
						initial: { title: "", takenOn: today(), teamIds: [teamId] },
						teams: teams.data ?? [],
						create: async (value) => (await createAlbum(teamId, value)).id,
					}}
					send={(albumId, prepared, onProgress, signal) =>
						uploadGalleryItem(teamId, albumId, prepared, onProgress, signal).then(() => undefined)
					}
					noImageConsent={noImageConsent.data ?? []}
					onUploaded={(albumId) => navigate(albumId)}
				/>
			)}
		</section>
	);
}
