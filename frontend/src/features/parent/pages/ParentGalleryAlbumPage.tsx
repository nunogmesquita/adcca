import { useNavigate, useParams } from "react-router";
import { fetchPortalGalleryAlbum } from "@/api/parentPortal";
import { BackLink, PageHeader, Panel } from "@/components/ui";
import { albumCounts } from "@/features/gallery/components/AlbumCard";
import { AlbumMedia } from "@/features/gallery/components/AlbumMedia";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { usePortalData } from "../hooks/usePortalData";
import { PARENT_BASE } from "../layout/ParentLayout";

/** An album's photos and videos for the parent: view, swipe through and download. */
export function ParentGalleryAlbumPage() {
	const { teamId = "", albumId = "" } = useParams<{ teamId: string; albumId: string }>();
	const navigate = useNavigate();
	const detail = usePortalData(() => fetchPortalGalleryAlbum(teamId, albumId), [teamId, albumId]);
	return (
		<div className="space-y-4">
			<BackLink onClick={() => navigate(`${PARENT_BASE}/galeria/${teamId}`)}>
				{t("gallery.back")}
			</BackLink>
			{detail.status !== "ready" ? (
				<Panel title={t("gallery.parent.title")} status={detail.status} onRetry={detail.reload} />
			) : (
				<>
					<PageHeader
						title={detail.data.album.title}
						subtitle={`${formatDate(detail.data.album.takenOn)} · ${albumCounts(detail.data.album.photoCount, detail.data.album.videoCount)}`}
					/>
					<AlbumMedia title={detail.data.album.title} items={detail.data.items} />
				</>
			)}
		</div>
	);
}
