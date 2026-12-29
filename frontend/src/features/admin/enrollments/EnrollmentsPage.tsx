import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { bulkDeleteAdminEnrollments, type EnrollmentSubmissionAdmin } from "@/api/enrollments";
import { SeasonSelector } from "@/components/ui/SeasonSelector";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { AdminListState } from "@/features/admin/shared/AdminListState";
import { AdminListTable } from "@/features/admin/shared/AdminListTable";
import { useBulkDelete } from "@/features/admin/shared/useBulkDelete";
import { useSeasonalAdminList } from "@/features/admin/shared/useSeasonalAdminList";
import { t } from "@/i18n";
import { CreateEnrollmentForm } from "./CreateEnrollmentForm";
import { EnrollmentForm } from "./EnrollmentForm";
import {
	type EnrollmentSortField,
	enrollmentsConfig,
	renderEnrollmentCell,
} from "./enrollments.config";

export function EnrollmentsPage() {
	const { id } = useParams<{ id: string }>();
	const [searchParams] = useSearchParams();
	const preselectedAthleteId = searchParams.get("athleteId");
	const navigate = useNavigate();
	const [editingEnrollment, setEditingEnrollment] = useState<EnrollmentSubmissionAdmin | null>(
		null,
	);
	const [showCreateForm, setShowCreateForm] = useState(!!preselectedAthleteId);

	const list = useSeasonalAdminList<EnrollmentSubmissionAdmin, EnrollmentSortField>(
		enrollmentsConfig,
		"inscricoes",
	);

	const bulk = useBulkDelete({
		removeMany: bulkDeleteAdminEnrollments,
		labelOf: (id) => {
			const item = list.items.find((i) => i.id === id);
			return item ? item.athlete.name : id;
		},
		refresh: list.refresh,
	});

	// Handle URL id param for editing
	useEffect(() => {
		if (id && list.items.length > 0) {
			const match = list.items.find((e) => e.id === id);
			if (match) setEditingEnrollment(match);
		}
	}, [id, list.items]);

	function handleFormDone() {
		setShowCreateForm(false);
		setEditingEnrollment(null);
		list.refresh();
		navigate("/admin/inscricoes");
	}

	if (showCreateForm) {
		return (
			<CreateEnrollmentForm
				season={list.selectedSeason}
				preselectedAthleteId={preselectedAthleteId ?? undefined}
				onSave={handleFormDone}
				onCancel={() => {
					setShowCreateForm(false);
					navigate("/admin/inscricoes");
				}}
			/>
		);
	}

	if (editingEnrollment) {
		return (
			<EnrollmentForm
				season={list.selectedSeason}
				enrollment={editingEnrollment}
				onClose={handleFormDone}
			/>
		);
	}

	return (
		<AdminListPage
			title={t("admin.enrollments.title")}
			subtitle={t("admin.enrollments.subtitle")}
			createLabel={t("admin.enrollments.createLabel")}
			onCreate={() => setShowCreateForm(true)}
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
					onBulkDelete={bulk.onBulkDelete}
				/>
				{bulk.resultDialog}
			</AdminListState>
		</AdminListPage>
	);
}
