import { type ReactNode, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type { EnrollmentSubmissionAdmin } from "@/api/enrollments";
import { fetchSeasons, type Season } from "@/api/seasons";
import { DataTable } from "@/components/table/DataTable";
import { FilterBar, FilterSelect } from "@/components/table/FilterBar";
import { EmptyState } from "@/components/ui";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { SeasonSelector } from "@/features/admin/shared/SeasonSelector";
import { useAdminList } from "@/features/admin/shared/useAdminList";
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
	const navigate = useNavigate();
	const [seasons, setSeasons] = useState<Season[]>([]);
	const [editingEnrollment, setEditingEnrollment] = useState<EnrollmentSubmissionAdmin | null>(
		null,
	);
	const [showCreateForm, setShowCreateForm] = useState(false);

	const list = useAdminList<EnrollmentSubmissionAdmin, EnrollmentSortField>(enrollmentsConfig);

	// Load seasons and set active
	useEffect(() => {
		fetchSeasons().then((data) => {
			setSeasons(data);
			const active = data.find((s) => s.active);
			if (active) list.setSelectedSeason(active.name);
		});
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
	if (list.loading) {
		content = <EmptyState message={t("common.loading")} className="mt-6" />;
	} else if (list.items.length === 0) {
		content = <EmptyState message={t("admin.enrollments.emptyState")} className="mt-6" />;
	} else {
		content = (
			<div className="mt-6">
				<FilterBar
					search={list.search}
					onSearchChange={list.setSearch}
					searchPlaceholder={enrollmentsConfig.searchPlaceholder}
					hasActiveFilters={list.hasActiveFilters}
					onClearFilters={list.clearFilters}
				>
					{filters.map((f) => (
						<FilterSelect
							key={f.key}
							label={f.label}
							value={list.filterValues[f.key] ?? ""}
							onChange={(v) => list.setFilterValue(f.key, v)}
							options={list.filterOptions[f.key] ?? f.options ?? []}
							placeholder={f.placeholder}
						/>
					))}
				</FilterBar>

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
					exportTitle={`Inscrições - ${list.selectedSeason}`}
					exportColumns={list.exportColumns}
					exportData={list.exportData}
					entityLabel="inscrições"
					onBulkDelete={list.handleBulkDelete}
				/>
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
