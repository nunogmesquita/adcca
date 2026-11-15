import { useEffect } from "react";
import { useNavigate, useParams } from "react-router";
import { fetchPortalGalleryTeam, markPortalGallerySeen } from "@/api/parentPortal";
import { BackLink, EmptyState, PageHeader, Panel } from "@/components/ui";
import { AlbumCard } from "@/features/gallery/components/AlbumCard";
import { t } from "@/i18n";
import { usePortalData } from "../hooks/usePortalData";
import { PARENT_BASE } from "../layout/ParentLayout";

/** One team's albums for the parent, newest first; opening this page marks them as seen. */
export function ParentGalleryTeamPage() {
	const { teamId = "" } = useParams<{ teamId: string }>();
	const navigate = useNavigate();
	const team = usePortalData(() => fetchPortalGalleryTeam(teamId), [teamId]);
	const shown = team.status === "ready";
	// Once the albums are on screen, with their "Novo" labels, they count as seen.
	useEffect(() => {
		if (shown) markPortalGallerySeen(teamId).catch(() => {});
	}, [shown, teamId]);
	return (
		<div className="max-w-4xl space-y-4">
			<BackLink onClick={() => navigate(`${PARENT_BASE}/galeria`)}>
				{t("gallery.parent.title")}
			</BackLink>
			{team.status !== "ready" ? (
				<Panel title={t("gallery.parent.title")} status={team.status} onRetry={team.reload} />
			) : (
				<>
					<PageHeader title={team.data.teamName} subtitle={team.data.athleteNames.join(", ")} />
					{team.data.albums.length === 0 ? (
						<EmptyState message={t("gallery.parent.teamEmpty")} variant="card" />
					) : (
						<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
							{team.data.albums.map((album) => (
								<AlbumCard
									key={album.id}
									to={`${PARENT_BASE}/galeria/${teamId}/${album.id}`}
									title={album.title}
									takenOn={album.takenOn}
									photoCount={album.photoCount}
									videoCount={album.videoCount}
									coverUrl={album.coverUrl}
									unseen={album.unseen}
								/>
							))}
						</div>
					)}
				</>
			)}
		</div>
	);
}
