import { useState } from "react";
import { useNavigate } from "react-router";
import { type AdminActivity, deleteActivity } from "@/api/activities";
import { SeasonSelector } from "@/components/ui/SeasonSelector";
import { usePanelBase, useReadOnly } from "@/contexts/ReadOnlyContext";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { AdminListState } from "@/features/admin/shared/AdminListState";
import { AdminListTable } from "@/features/admin/shared/AdminListTable";
import { useBulkDelete } from "@/features/admin/shared/useBulkDelete";
import { useSeasonalAdminList } from "@/features/admin/shared/useSeasonalAdminList";
import { t } from "@/i18n";
import { type ActivitySortField, activitiesConfig, renderActivityCell } from "./activities.config";
import { activitiesUrl } from "./activitiesUrl";
import { CreateActivityForm } from "./CreateActivityForm";

export function ActivitiesPage() {
	const navigate = useNavigate();
	const panelBase = usePanelBase();
	const readOnly = useReadOnly();
	const [showCreateForm, setShowCreateForm] = useState(false);

	const list = useSeasonalAdminList<AdminActivity, ActivitySortField>(
		activitiesConfig,
		"atividades",
	);

	const bulk = useBulkDelete({
		remove: async (id) => {
			const result = await deleteActivity(id);
			if (!result.deleted) throw new Error(result.message);
		},
		labelOf: (id) => {
			const item = list.items.find((i) => i.id === id);
			return item ? `${item.sport} — ${item.level}` : id;
		},
		refresh: list.refresh,
	});

	if (showCreateForm) {
		return (
			<CreateActivityForm
				season={list.selectedSeason}
				onSave={() => {
					setShowCreateForm(false);
					list.refresh();
					navigate(activitiesUrl(panelBase, list.selectedSeason));
				}}
				onCancel={() => {
					setShowCreateForm(false);
					navigate(activitiesUrl(panelBase, list.selectedSeason));
				}}
			/>
		);
	}

	return (
		<AdminListPage
			title={t("admin.activities.title")}
			subtitle={t("admin.activities.subtitle")}
			createLabel={t("admin.activities.createLabel")}
			onCreate={() => setShowCreateForm(true)}
			seasonSelector={<SeasonSelector season={list.season} />}
			readOnly={readOnly}
		>
			<AdminListState list={list} emptyMessage={t("admin.activities.emptyState")} className="mt-6">
				<AdminFilterBar list={list} />

				<AdminListTable
					list={list}
					renderCell={renderActivityCell}
					rowHref={(a) => `${panelBase}/atividades/${a.id}`}
					exportTitle={`Atividades - ${list.selectedSeason}`}
					entityLabel={t("admin.activities.entityLabel")}
					readOnly={readOnly}
					onBulkDelete={bulk.onBulkDelete}
				/>
				{bulk.resultDialog}
			</AdminListState>
		</AdminListPage>
	);
}
