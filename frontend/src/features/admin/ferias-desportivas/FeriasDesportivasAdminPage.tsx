import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import {
	closeFeriasEdition,
	deleteFeriasEdition,
	deleteFeriasEnrollment,
	fetchAdminFeriasEditions,
	openFeriasEdition,
} from "@/api/adminFeriasDesportivas";
import {
	FERIAS_TYPE_LABELS,
	FERIAS_TYPES,
	type FeriasDesportivasEdition,
	type FeriasDesportivasEnrollmentResponse,
	type FeriasDesportivasType,
} from "@/api/feriasDesportivas";
import { Button, ConfirmDialog, ICONS, Icon, type MenuAction } from "@/components/ui";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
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
import { todayIso } from "@/utils/dateUtils";
import { AttendanceExportDialog } from "./AttendanceExportDialog";
import { FeriasWaitlistPanel } from "./FeriasWaitlistPanel";
import {
	createFeriasEnrollmentsConfig,
	type FeriasEnrollmentSortField,
	renderFeriasEnrollmentCell,
} from "./feriasEnrollments.config";

const EDITIONS_API = {
	fetch: fetchAdminFeriasEditions,
	open: openFeriasEdition,
	close: closeFeriasEdition,
};

/**
 * The tab to open on: the open edition (the earliest, if several), else the next one to start,
 * else the first that exists.
 */
export function defaultTab(
	editions: FeriasDesportivasEdition[],
	today: string = todayIso(),
): FeriasDesportivasType {
	const byStart = [...editions].sort((a, b) => a.startDate.localeCompare(b.startDate));
	const pick =
		byStart.find((e) => e.isOpen) ??
		byStart.find((e) => e.startDate >= today) ??
		FERIAS_TYPES.map((type) => editions.find((e) => e.type === type)).find(Boolean);
	return (pick?.type as FeriasDesportivasType | undefined) ?? "SEPTEMBER";
}

export function FeriasDesportivasAdminPage() {
	const navigate = useNavigate();
	const season = useRememberedSeasonSelection("ferias");
	const { selectedSeason } = season;
	const [activeTab, setActiveTab] = useState<FeriasDesportivasType>("SEPTEMBER");
	const openDefaultTab = useCallback(
		(loaded: FeriasDesportivasEdition[]) => setActiveTab(defaultTab(loaded)),
		[],
	);
	const editions = useCampEditions(selectedSeason, EDITIONS_API, openDefaultTab);
	const [showAttendanceExport, setShowAttendanceExport] = useState(false);
	const [deletingEdition, setDeletingEdition] = useState(false);

	const currentEdition = editions.all.find((e) => e.type === activeTab) ?? null;

	// Create config for the enrollment list based on current edition
	const config = useMemo(
		() => createFeriasEnrollmentsConfig(currentEdition?.id ?? null),
		[currentEdition?.id],
	);

	const list = useAdminList<FeriasDesportivasEnrollmentResponse, FeriasEnrollmentSortField>(config);

	const bulk = useBulkDelete({
		remove: deleteFeriasEnrollment,
		labelOf: (id) => list.items.find((item) => item.id === id)?.childName ?? id,
		refresh: list.refresh,
	});

	const hasBookings = list.items.length > 0;

	function emailGuardians() {
		const emails = [
			...new Set(list.items.filter((e) => e.status !== "CANCELLED").map((e) => e.parentEmail)),
		];
		if (emails.length === 0) return;
		window.open(`mailto:?bcc=${emails.join(",")}`, "_blank");
	}

	const pageMenuActions: MenuAction[] = hasBookings
		? [
				{
					key: "email",
					label: t("admin.feriasDesportivas.emailGuardians"),
					icon: ICONS.email,
					onSelect: emailGuardians,
				},
				{
					key: "attendance",
					label: t("admin.feriasDesportivas.exportAttendance"),
					icon: ICONS.download,
					onSelect: () => setShowAttendanceExport(true),
				},
			]
		: [];

	return (
		<AdminListPage
			actions={
				hasBookings && (
					<>
						<Button
							variant="outline"
							onClick={emailGuardians}
							title={t("admin.feriasDesportivas.emailGuardiansTitle")}
						>
							<Icon name={ICONS.email} size={18} />
							{t("admin.feriasDesportivas.emailGuardians")}
						</Button>
						<Button variant="outline" onClick={() => setShowAttendanceExport(true)}>
							<Icon name={ICONS.download} size={18} />
							{t("admin.feriasDesportivas.exportAttendance")}
						</Button>
					</>
				)
			}
			// On phones the page's chrome lives in the header menu.
			menuActions={pageMenuActions}
			title={t("admin.feriasDesportivas.title")}
			subtitle={t("admin.feriasDesportivas.subtitle")}
			createLabel={currentEdition ? t("admin.feriasDesportivas.createLabel") : undefined}
			onCreate={
				currentEdition
					? () => navigate(`/admin/ferias-desportivas/new?edition=${currentEdition.id}`)
					: undefined
			}
			seasonSelector={<SeasonSelector season={season} />}
		>
			{/* Tab bar: one line that scrolls sideways on narrow phones rather than breaking words. */}
			<div className="-mx-4 flex items-center gap-1 overflow-x-auto border-b border-border px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
				{FERIAS_TYPES.map((type) => {
					const edition = editions.all.find((e) => e.type === type);
					const isActive = activeTab === type;
					return (
						<button
							key={type}
							type="button"
							onClick={() => setActiveTab(type)}
							aria-pressed={isActive}
							className={`relative flex min-h-11 shrink-0 cursor-pointer items-center whitespace-nowrap px-3 text-sm font-medium transition sm:px-4 ${
								isActive ? "font-semibold text-navy-ink" : "text-text-muted hover:text-navy-ink"
							}`}
						>
							{FERIAS_TYPE_LABELS[type]}
							{edition && (
								<span
									className={`ml-1.5 inline-block h-2 w-2 rounded-full ${
										edition.isOpen ? "bg-status-success-text" : "bg-status-danger-text"
									}`}
									title={
										edition.isOpen
											? t("admin.feriasDesportivas.editionOpen")
											: t("admin.feriasDesportivas.editionClosed")
									}
								/>
							)}
							{isActive && <span className="absolute bottom-0 left-0 right-0 h-[3px] bg-primary" />}
						</button>
					);
				})}
			</div>

			{/* Edition info bar */}
			{currentEdition && (
				<EditionInfoBar
					className="mt-4"
					name={currentEdition.name}
					startDate={currentEdition.startDate}
					endDate={currentEdition.endDate}
					capacityLabel={
						currentEdition.maxCapacity
							? t("admin.feriasDesportivas.spots", { max: String(currentEdition.maxCapacity) })
							: undefined
					}
					isOpen={currentEdition.isOpen}
					openLabel={t("admin.feriasDesportivas.editionOpen")}
					closedLabel={t("admin.feriasDesportivas.editionClosed")}
					toggleLabel={
						currentEdition.isOpen
							? t("admin.feriasDesportivas.closeEdition")
							: t("admin.feriasDesportivas.openEdition")
					}
					editLabel={t("admin.feriasDesportivas.editEdition")}
					onToggleOpen={() => editions.toggleOpen(currentEdition)}
					onEdit={() => navigate(`/admin/ferias-desportivas/editions/${currentEdition.id}/edit`)}
					deleteLabel={t("common.delete")}
					onDelete={() => setDeletingEdition(true)}
				/>
			)}

			{currentEdition && <CampRefundsPanel kind="FERIAS" editionId={currentEdition.id} />}
			{currentEdition && (
				<FeriasWaitlistPanel editionId={currentEdition.id} onChanged={list.refresh} />
			)}

			{editions.loading || currentEdition ? (
				<AdminListState
					list={list}
					waiting={editions.loading}
					emptyMessage={t("admin.feriasDesportivas.emptyState")}
					className="mt-4"
				>
					<AdminFilterBar list={list} />

					<AdminListTable
						list={list}
						renderCell={renderFeriasEnrollmentCell}
						rowHref={(e) => `/admin/ferias-desportivas/${e.id}`}
						exportTitle={`${t("admin.feriasDesportivas.title")} - ${FERIAS_TYPE_LABELS[activeTab]} - ${selectedSeason}`}
						entityLabel={t("admin.feriasDesportivas.entityLabel")}
						onBulkDelete={bulk.onBulkDelete}
					/>
					{bulk.resultDialog}
				</AdminListState>
			) : (
				<NoEdition
					message={t("admin.feriasDesportivas.noEdition", { type: FERIAS_TYPE_LABELS[activeTab] })}
					createLabel={t("admin.feriasDesportivas.createEdition")}
					onCreate={() =>
						navigate(
							`/admin/ferias-desportivas/editions/new?type=${activeTab}&season=${selectedSeason}`,
						)
					}
				/>
			)}

			{deletingEdition && currentEdition && (
				<ConfirmDialog
					open
					title={t("admin.feriasDesportivas.editionForm.deleteTitle")}
					message={t("admin.feriasDesportivas.editionForm.deleteMessage")}
					confirmLabel={t("admin.feriasDesportivas.editionForm.deleteConfirm")}
					onConfirm={async () => {
						try {
							await deleteFeriasEdition(currentEdition.id);
							editions.remove(currentEdition.id);
						} catch (err) {
							reportRequestFailure(err);
						} finally {
							setDeletingEdition(false);
						}
					}}
					onCancel={() => setDeletingEdition(false)}
				/>
			)}

			{showAttendanceExport && currentEdition && (
				<AttendanceExportDialog
					edition={currentEdition}
					enrollments={list.items}
					onClose={() => setShowAttendanceExport(false)}
				/>
			)}
		</AdminListPage>
	);
}
