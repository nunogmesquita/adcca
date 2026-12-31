import type { EnrollmentSubmissionAdmin } from "@/api/enrollments";
import { SeasonSelector } from "@/components/ui/SeasonSelector";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { AdminListState } from "@/features/admin/shared/AdminListState";
import { AdminListTable } from "@/features/admin/shared/AdminListTable";
import { useSeasonalAdminList } from "@/features/admin/shared/useSeasonalAdminList";
import { t } from "@/i18n";
import {
	type EnrollmentSortField,
	enrollmentsConfig,
	renderEnrollmentCell,
} from "./enrollments.config";

/** What parents sent, season by season. Nothing changes here: that is done on each athlete's page. */
export function EnrollmentsPage() {
	const list = useSeasonalAdminList<EnrollmentSubmissionAdmin, EnrollmentSortField>(
		enrollmentsConfig,
		"inscricoes",
	);

	return (
		<AdminListPage
			title={t("admin.enrollments.title")}
			subtitle={t("admin.enrollments.subtitle")}
			seasonSelector={<SeasonSelector season={list.season} />}
		>
			<AdminListState list={list} emptyMessage={t("admin.enrollments.emptyState")} className="mt-6">
				<AdminFilterBar list={list} />
				<AdminListTable
					list={list}
					renderCell={renderEnrollmentCell}
					rowHref={(e) => `/admin/inscricoes/${e.id}`}
					exportTitle={t("admin.enrollments.exportTitle", { season: list.selectedSeason })}
					entityLabel={t("admin.enrollments.entityLabel")}
				/>
			</AdminListState>
		</AdminListPage>
	);
}
