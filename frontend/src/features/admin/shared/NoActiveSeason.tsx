import { Link } from "react-router";
import { EmptyState } from "@/components/ui";
import { t } from "@/i18n";

const SETTINGS_PATH = "/admin/configuracoes";

/** Page-level placeholder for data that only exists within the active season. */
export function NoActiveSeasonState({ className = "" }: Readonly<{ className?: string }>) {
	return (
		<EmptyState
			variant="card"
			className={className}
			message={t("admin.shared.noActiveSeason")}
			action={
				<Link to={SETTINGS_PATH} className="text-sm font-medium text-primary hover:underline">
					{t("admin.shared.goToSeasons")}
				</Link>
			}
		/>
	);
}

/** Layout-wide warning shown above every admin page while no season is active. */
export function NoActiveSeasonBanner() {
	return (
		<div
			role="alert"
			className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-status-warning-text/20 bg-status-warning-bg px-4 py-3 text-sm text-status-warning-text"
		>
			<span>{t("admin.shared.noActiveSeasonBanner")}</span>
			<Link to={SETTINGS_PATH} className="font-medium underline">
				{t("admin.shared.goToSeasons")}
			</Link>
		</div>
	);
}
