import { useNavigate, useParams } from "react-router";
import { fetchGalleryTeams } from "@/api/gallery";
import { BackLink, PageHeader } from "@/components/ui";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { AlbumPage } from "./AlbumPage";
import { GalleryPage } from "./GalleryPage";

/** The coach's "Galeria" tab and its albums, inside the team hub (which names the team). */
export function CoachGalleryPage() {
	const { teamId = "" } = useParams<{ teamId: string }>();
	return <GalleryPage teamId={teamId} />;
}

export function CoachAlbumPage() {
	const { teamId = "" } = useParams<{ teamId: string }>();
	return <AlbumPage teamId={teamId} />;
}

/** The admin's way into a team's gallery, from Equipas: the same page under the team's name. */
function AdminTeamHeader({ teamId }: Readonly<{ teamId: string }>) {
	const navigate = useNavigate();
	const teams = useAsync(() => fetchGalleryTeams(teamId), [teamId]);
	const name = teams.data?.find((team) => team.id === teamId)?.name ?? "";
	return (
		<>
			<BackLink onClick={() => navigate("/admin/equipas")}>{t("gallery.admin.back")}</BackLink>
			<PageHeader
				title={name ? t("gallery.admin.title", { team: name }) : t("gallery.title")}
				subtitle={t("gallery.subtitle")}
			/>
		</>
	);
}

export function AdminGalleryPage() {
	const { teamId = "" } = useParams<{ teamId: string }>();
	return (
		<div className="space-y-4">
			<AdminTeamHeader teamId={teamId} />
			<GalleryPage teamId={teamId} titled={false} />
		</div>
	);
}

export function AdminAlbumPage() {
	const { teamId = "" } = useParams<{ teamId: string }>();
	return <AlbumPage teamId={teamId} />;
}
