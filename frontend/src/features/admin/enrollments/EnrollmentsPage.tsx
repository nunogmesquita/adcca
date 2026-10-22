import { type ReactNode, useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { deleteAdminEnrollment, type EnrollmentSubmissionAdmin } from "@/api/enrollments";
import { fetchSeasons, type Season } from "@/api/seasons";
import { DataTable } from "@/components/table/DataTable";
import { EmptyState } from "@/components/ui";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { NoActiveSeasonState } from "@/features/admin/shared/NoActiveSeason";
import { SeasonSelector } from "@/features/admin/shared/SeasonSelector";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { useBulkDelete } from "@/features/admin/shared/useBulkDelete";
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
	const [seasons, setSeasons] = useState<Season[]>([]);
	const [seasonError, setSeasonError] = useState<string | null>(null);
	const [editingEnrollment, setEditingEnrollment] = useState<EnrollmentSubmissionAdmin | null>(
		null,
	);
	const [showCreateForm, setShowCreateForm] = useState(!!preselectedAthleteId);

	const list = useAdminList<EnrollmentSubmissionAdmin, EnrollmentSortField>(enrollmentsConfig);

	const bulk = useBulkDelete({
		remove: async (id) => {
			const result = await deleteAdminEnrollment(id);
			if (!result.deleted) throw new Error(result.message);
		},
		labelOf: (id) => {
			const item = list.items.find((i) => i.id === id);
			return item ? item.athlete.name : id;
		},
		refresh: list.refresh,
	});

	// Load seasons and set active
	useEffect(() => {
		fetchSeasons()
			.then((data) => {
				setSeasons(data);
				const active = data.find((s) => s.active);
				if (active) list.setSelectedSeason(active.name);
			})
			.catch(() => setSeasonError(t("common.loadError")));
	}, [list.setSelectedSeason]);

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
				onSave={handleFormDone}
				onCancel={() => {
					setEditingEnrollment(null);
					navigate("/admin/inscricoes");
				}}
			/>
		);
	}

	const filters = enrollmentsConfig.filters ?? [];

	let content: ReactNode;
	if (seasonError) {
		content = <EmptyState message={seasonError} variant="card" className="mt-6" />;
	} else if (list.noActiveSeason) {
		content = <NoActiveSeasonState className="mt-6" />;
	} else if (list.loading) {
		content = <EmptyState message={t("common.loading")} className="mt-6" />;
	} else if (list.error) {
		content = <EmptyState message={list.error} variant="card" className="mt-6" />;
	} else if (list.items.length === 0) {
		content = <EmptyState message={t("admin.enrollments.emptyState")} className="mt-6" />;
	} else {
		content = (
			<div className="mt-6">
				<AdminFilterBar
					search={list.search}
					onSearchChange={list.setSearch}
					searchPlaceholder={enrollmentsConfig.searchPlaceholder}
					hasActiveFilters={list.hasActiveFilters}
					onClearFilters={list.clearFilters}
					filters={filters}
					filterValues={list.filterValues}
					onFilterChange={list.setFilterValue}
					filterOptions={list.filterOptions}
				/>

				{list.hasActiveFilters && (
					<p className="mb-2 text-xs text-text-light">
						{t("admin.enrollments.countFiltered", {
							filtered: String(list.filtered.length),
							total: String(list.items.length),
						})}
					</p>
				)}

				<DataTable
					columns={enrollmentsConfig.columns}
					rows={list.sorted}
					renderCell={renderEnrollmentCell}
					sortField={list.sortField}
					sortDir={list.sortDir}
					onSort={list.handleSort}
					onRowClick={(e) => navigate(`/admin/inscricoes/${e.id}`)}
					exportTitle={t("admin.enrollments.exportTitle", { season: list.selectedSeason })}
					exportColumns={list.exportColumns}
					exportData={list.exportData}
					entityLabel={t("admin.enrollments.entityLabel")}
					onBulkDelete={bulk.onBulkDelete}
				/>
				{bulk.resultDialog}
			</div>
		);
	}

	return (
		<AdminListPage
			title={t("admin.enrollments.title")}
			subtitle={t("admin.enrollments.subtitle")}
			createLabel={t("admin.enrollments.createLabel")}
			onCreate={() => setShowCreateForm(true)}
			seasonSelector={
				<SeasonSelector
					seasons={seasons}
					selected={list.selectedSeason}
					onSelect={list.setSelectedSeason}
				/>
			}
		>
			{content}
		</AdminListPage>
	);
}
