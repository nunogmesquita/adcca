import { useMemo } from "react";
import { useNavigate } from "react-router";
import {
	closeColoniasEdition,
	deleteColoniasEnrollment,
	fetchAdminColoniasEditions,
	openColoniasEdition,
} from "@/api/adminColonias";
import type { ColoniasEnrollmentResponse } from "@/api/colonias";
import { SeasonSelector } from "@/components/ui/SeasonSelector";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { AdminListState } from "@/features/admin/shared/AdminListState";
import { AdminListTable } from "@/features/admin/shared/AdminListTable";
import { CampRefundsPanel } from "@/features/admin/shared/CampRefundsPanel";
import { EditionInfoBar } from "@/features/admin/shared/EditionInfoBar";
import { NoEdition } from "@/features/admin/shared/NoEdition";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { useBulkDelete } from "@/features/admin/shared/useBulkDelete";
import { useCampEditions } from "@/features/admin/shared/useCampEditions";
import { useRememberedSeasonSelection } from "@/hooks/useRememberedSeasonSelection";
import { t } from "@/i18n";
import {
	type ColoniasEnrollmentSortField,
	createColoniasEnrollmentsConfig,
	renderColoniasEnrollmentCell,
} from "./coloniasEnrollments.config";

const EDITIONS_API = {
	fetch: fetchAdminColoniasEditions,
	open: openColoniasEdition,
	close: closeColoniasEdition,
};

export function ColoniasAdminPage() {
	const navigate = useNavigate();
	const season = useRememberedSeasonSelection("colonias");
	const { selectedSeason } = season;
	const editions = useCampEditions(selectedSeason, EDITIONS_API);
	// Colónias has one edition a season.
	const currentEdition = editions.all[0] ?? null;

	// Config for enrollment list
	const config = useMemo(
		() => createColoniasEnrollmentsConfig(currentEdition?.id ?? null),
		[currentEdition?.id],
	);

	const list = useAdminList<ColoniasEnrollmentResponse, ColoniasEnrollmentSortField>(config);

	const bulk = useBulkDelete({
		remove: deleteColoniasEnrollment,
		labelOf: (id) => list.items.find((item) => item.id === id)?.childName ?? id,
		refresh: list.refresh,
	});

	return (
		<AdminListPage
			title={t("admin.colonias.title")}
			subtitle={t("admin.colonias.subtitle")}
			createLabel={currentEdition ? t("admin.colonias.createLabel") : undefined}
			onCreate={
				currentEdition
					? () => navigate(`/admin/colonias/new?edition=${currentEdition.id}`)
					: undefined
			}
			seasonSelector={<SeasonSelector season={season} />}
		>
			{/* Edition info bar */}
			{currentEdition && (
				<EditionInfoBar
					name={currentEdition.name}
					startDate={currentEdition.startDate}
					endDate={currentEdition.endDate}
					capacityLabel={
						currentEdition.maxCapacity
							? t("admin.colonias.spotsLabel", {
									count: String(currentEdition.enrollmentCount),
									max: String(currentEdition.maxCapacity),
								})
							: t("admin.colonias.enrollmentsLabel", {
									count: String(currentEdition.enrollmentCount),
								})
					}
					isOpen={currentEdition.isOpen}
					openLabel={t("admin.colonias.openLabel")}
					closedLabel={t("admin.colonias.closedLabel")}
					toggleLabel={
						currentEdition.isOpen ? t("admin.colonias.closeAction") : t("admin.colonias.openAction")
					}
					editLabel={t("admin.colonias.editEdition")}
					onToggleOpen={() => editions.toggleOpen(currentEdition)}
					onEdit={() => navigate(`/admin/colonias/editions/${currentEdition.id}/edit`)}
				/>
			)}

			{currentEdition && <CampRefundsPanel kind="COLONIAS" editionId={currentEdition.id} />}

			{editions.loading || currentEdition ? (
				<AdminListState
					list={list}
					waiting={editions.loading}
					emptyMessage={t("admin.colonias.emptyState")}
					className="mt-4"
				>
					<AdminFilterBar list={list} />

					<AdminListTable
						list={list}
						renderCell={renderColoniasEnrollmentCell}
						rowHref={(e) => `/admin/colonias/${e.id}`}
						exportTitle={`${t("admin.colonias.title")} - ${currentEdition?.name} - ${selectedSeason}`}
						entityLabel={t("admin.colonias.entityLabel")}
						onBulkDelete={bulk.onBulkDelete}
					/>
					{bulk.resultDialog}
				</AdminListState>
			) : (
				<NoEdition
					message={t("admin.colonias.noEdition")}
					createLabel={t("admin.colonias.createEdition")}
					onCreate={() => navigate(`/admin/colonias/editions/new?season=${selectedSeason}`)}
				/>
			)}
		</AdminListPage>
	);
}
