import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { type AthleteDetail, type AthleteListItem } from "@/api/athletes";
import { DataTable } from "@/components/table/DataTable";
import { FilterBar, FilterSelect } from "@/components/table/FilterBar";
import { EmptyState } from "@/components/ui";
import type { ExameMedicoData } from "@/utils/fillExameMedico";
import {
	downloadExameMedicoZip,
	isEligibleForExameMedico,
	printExameMedicoBulk,
} from "@/utils/fillExameMedico";
import type { Modelo2Data } from "@/utils/fillModelo2";
import { downloadModelo2Zip, printModelo2Bulk } from "@/utils/fillModelo2";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { type BulkPdfEntry, type BulkPdfGroup, BulkPdfDialog } from "@/features/admin/shared/BulkPdfDialog";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { CreateAthleteForm } from "./components/CreateAthleteForm";
import { type AthleteSortField, athletesConfig, renderAthleteCell } from "./athletes.config";

// --- Futsal level helpers ---
const LEVEL_ORDER = [
	"Petizes",
	"Traquinas",
	"Benjamins",
	"Infantis",
	"Iniciados",
	"Juvenis",
	"Juniores",
];

function formatLevel(key: string | null | undefined) {
	return key ?? "";
}

function byLevel(a: AthleteListItem, b: AthleteListItem) {
	return (
		LEVEL_ORDER.indexOf(a.futsalLevel ?? "") - LEVEL_ORDER.indexOf(b.futsalLevel ?? "") ||
		a.name.localeCompare(b.name, "pt")
	);
}

export function AthletesPage() {
	const navigate = useNavigate();
	const [showCreateForm, setShowCreateForm] = useState(false);
	const [showModelo2Dialog, setShowModelo2Dialog] = useState(false);
	const [showExameMedicoDialog, setShowExameMedicoDialog] = useState(false);

	const list = useAdminList<AthleteListItem, AthleteSortField>(athletesConfig);

	// --- Domain-specific computed data for bulk PDFs ---
	const futsalAthletes = useMemo(
		() => list.filtered.filter((a) => a.activeSports.includes("Futsal")),
		[list.filtered],
	);

	const athletesForExameMedico = useMemo(
		() => list.filtered.filter((a) => isEligibleForExameMedico(a.birthDate)),
		[list.filtered],
	);

	const modelo2Groups: BulkPdfGroup[] = useMemo(() => {
		const sortedForGroups = [...futsalAthletes].sort(byLevel);
		const map = new Map<string, string[]>();
		for (const a of sortedForGroups) {
			const key = a.futsalLevel ?? "";
			if (!map.has(key)) map.set(key, []);
			map.get(key)?.push(a.id);
		}
		return [...map.entries()].map(([key, ids]) => ({
			key,
			label: `${formatLevel(key) || "Sem escalão"} (${ids.length})`,
			athleteIds: ids,
			zipName: `modelo2_${(formatLevel(key) || "escalao").toLowerCase()}.zip`,
		}));
	}, [futsalAthletes]);

	// --- Entry builders ---
	const buildModelo2Entry = (
		listItem: AthleteListItem,
		full: AthleteDetail,
	): BulkPdfEntry<Modelo2Data> => ({
		filename: `modelo2_${full.name.replace(/\s+/g, "_")}.pdf`,
		data: {
			athleteName: full.name,
			birthDate: full.birthDate,
			gender: full.gender,
			nif: full.nif,
			cc: full.cc,
			niss: full.niss,
			healthNumber: full.healthNumber,
			address: full.address,
			zipCode: full.zipCode,
			city: full.city,
			phone: full.phone,
			parentName: full.parent.name,
			parentPhone: full.parent.phone,
			parentEmail: full.parent.email,
			parentRelation: full.parent.relation,
			parentCc: full.parent.cc,
			parentCcValidity: full.parent.ccValidity,
			level: formatLevel(listItem.futsalLevel),
		},
	});

	const buildExameMedicoEntry = (
		_listItem: AthleteListItem,
		full: AthleteDetail,
	): BulkPdfEntry<ExameMedicoData> => ({
		filename: `exame_medico_${full.name.replace(/\s+/g, "_")}.pdf`,
		data: {
			athleteName: full.name,
			birthDate: full.birthDate,
			cc: full.cc,
			address: full.address,
			zipCode: full.zipCode,
			city: full.city,
			phone: full.phone,
			parentPhone: full.parent.phone,
		},
	});

	// --- Render ---
	if (showCreateForm) {
		return (
			<CreateAthleteForm
				onSave={(id) => {
					setShowCreateForm(false);
					navigate(`/admin/atletas/${id}`);
				}}
				onCancel={() => setShowCreateForm(false)}
			/>
		);
	}

	const actions = (
		<>
			{futsalAthletes.length > 0 && (
				<button
					type="button"
					onClick={() => setShowModelo2Dialog(true)}
					className="rounded-lg border border-border bg-white px-4 py-2 text-sm font-semibold text-text hover:bg-bg-light cursor-pointer"
				>
					Modelo 2 Futsal ({futsalAthletes.length})
				</button>
			)}
			{athletesForExameMedico.length > 0 && (
				<button
					type="button"
					onClick={() => setShowExameMedicoDialog(true)}
					className="rounded-lg border border-border bg-white px-4 py-2 text-sm font-semibold text-text hover:bg-bg-light cursor-pointer"
				>
					Exame Médico ({athletesForExameMedico.length})
				</button>
			)}
		</>
	);

	const filters = athletesConfig.filters ?? [];

	return (
		<AdminListPage
			title="Atletas"
			subtitle="Lista de todos os atletas registados"
			createLabel="Novo atleta"
			onCreate={() => setShowCreateForm(true)}
			actions={actions}
		>
			{list.loading ? (
				<EmptyState message="A carregar..." />
			) : list.items.length === 0 ? (
				<EmptyState message="Nenhum atleta registado." />
			) : (
				<>
					<FilterBar
						search={list.search}
						onSearchChange={list.setSearch}
						searchPlaceholder={athletesConfig.searchPlaceholder}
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
								id={f.id}
							/>
						))}
					</FilterBar>

					{list.hasActiveFilters && (
						<p className="mb-2 text-xs text-text-light">
							{list.filtered.length} de {list.items.length} atletas
						</p>
					)}

					<DataTable
						columns={athletesConfig.columns}
						rows={list.sorted}
						renderCell={renderAthleteCell}
						sortField={list.sortField}
						sortDir={list.sortDir}
						onSort={list.handleSort}
						onRowClick={(a) => navigate(`/admin/atletas/${a.id}`)}
						exportTitle="Atletas"
						exportColumns={list.exportColumns}
						exportData={list.exportData}
						entityLabel="atletas"
						onBulkDelete={list.handleBulkDelete}
					/>
				</>
			)}

			{showModelo2Dialog && (
				<BulkPdfDialog<Modelo2Data>
					title="Modelo 2 — Atletas Futsal"
					subtitle="Selecione os atletas e gere por escalão ou em conjunto."
					athletes={futsalAthletes}
					onBuildEntry={buildModelo2Entry}
					onPrint={(entries) => printModelo2Bulk(entries.map((e) => e.data))}
					onDownload={(entries, zipName) => downloadModelo2Zip(entries, zipName)}
					defaultZipName="modelo2_futsal.zip"
					groups={modelo2Groups}
					onClose={() => setShowModelo2Dialog(false)}
				/>
			)}
			{showExameMedicoDialog && (
				<BulkPdfDialog<ExameMedicoData>
					title="Exame Médico — Atletas"
					subtitle="Selecione os atletas (≥ 6 anos) e gere os Exames Médicos."
					athletes={athletesForExameMedico}
					onBuildEntry={buildExameMedicoEntry}
					onPrint={(entries) => printExameMedicoBulk(entries.map((e) => e.data))}
					onDownload={(entries, zipName) => downloadExameMedicoZip(entries, zipName)}
					defaultZipName="exame_medico.zip"
					onClose={() => setShowExameMedicoDialog(false)}
				/>
			)}
		</AdminListPage>
	);
}
