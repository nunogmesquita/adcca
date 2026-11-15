import { Link } from "react-router";
import { fetchPortalGallery } from "@/api/parentPortal";
import { Badge, EmptyState, Icon, PageHeader, Panel } from "@/components/ui";
import { t } from "@/i18n";
import { usePortalData } from "../hooks/usePortalData";
import { PARENT_BASE } from "../layout/ParentLayout";

/** Galeria: one card per team the parent's children are on, with what is new since the last visit. */
export function ParentGalleryPage() {
	const teams = usePortalData(fetchPortalGallery, []);
	return (
		<div className="max-w-3xl space-y-4">
			<PageHeader title={t("gallery.parent.title")} subtitle={t("gallery.parent.subtitle")} />
			{teams.status !== "ready" ? (
				<Panel title={t("gallery.parent.title")} status={teams.status} onRetry={teams.reload} />
			) : teams.data.length === 0 ? (
				<EmptyState message={t("gallery.parent.empty")} variant="card" />
			) : (
				<div className="grid gap-4 sm:grid-cols-2">
					{teams.data.map((team) => (
						<Link
							key={team.teamId}
							to={`${PARENT_BASE}/galeria/${team.teamId}`}
							className="group overflow-hidden rounded-xl border border-border bg-surface transition hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
						>
							<div className="grid h-28 grid-cols-3 gap-0.5 bg-surface-container">
								{[0, 1, 2].map((i) =>
									team.previewUrls[i] ? (
										<img
											key={i}
											src={team.previewUrls[i]}
											alt=""
											loading="lazy"
											className="h-full w-full object-cover"
										/>
									) : (
										<span key={i} className="flex items-center justify-center text-text-light">
											{i === 0 && <Icon name="photo_library" size={28} />}
										</span>
									),
								)}
							</div>
							<div className="flex items-center justify-between gap-3 px-4 py-3">
								<span className="min-w-0">
									<span className="block font-semibold text-on-surface group-hover:text-primary">
										{team.teamName}
									</span>
									<span className="block text-sm text-text-light">
										{team.athleteNames.join(", ")} ·{" "}
										{team.albumCount === 0
											? t("gallery.parent.noAlbums")
											: team.albumCount === 1
												? t("gallery.parent.album")
												: t("gallery.parent.albums", { count: team.albumCount })}
									</span>
								</span>
								{team.newCount > 0 && (
									<Badge variant="primary" className="shrink-0">
										{t("gallery.parent.new", { count: team.newCount })}
									</Badge>
								)}
							</div>
						</Link>
					))}
				</div>
			)}
		</div>
	);
}
