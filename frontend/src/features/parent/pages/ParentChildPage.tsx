import { type ReactNode, useState } from "react";
import { Link, useParams } from "react-router";
import {
	deletePortalDocument,
	fetchPortalAthlete,
	fetchPortalAttendance,
	fetchPortalEquipmentOrders,
	type PortalAthlete,
	type PortalEnrollment,
	type PortalEquipmentOrder,
	type PortalScheduleSlot,
} from "@/api/parentPortal";
import {
	Avatar,
	BackButton,
	Button,
	buttonClasses,
	ConfirmDialog,
	DocumentList,
	DocumentRow,
	EmptyState,
	ICONS,
	LinkCard,
	PageHeader,
	Panel,
} from "@/components/ui";
import { DetailField } from "@/components/ui/DetailField";
import { DetailSection } from "@/components/ui/DetailSection";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { emdStatusLabel } from "@/components/ui/status";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { initials } from "@/utils/initials";
import { money } from "@/utils/money";
import { formatSchoolYear } from "@/utils/schoolYear";
import { AttendanceSummary } from "../components/AttendanceSummary";
import { CancelEnrollmentDialog } from "../components/CancelEnrollmentDialog";
import { ChildEditDialog } from "../components/ChildEditDialog";
import { ConsentRow } from "../components/ConsentRow";
import { DocumentReplaceDialog } from "../components/DocumentReplaceDialog";
import { OriginalSubmissionDialog } from "../components/OriginalSubmissionDialog";
import { usePortalData } from "../hooks/usePortalData";
import { useParentPortal } from "../layout/ParentPortalContext";
import { addActivityPath, equipmentOrderPath, renewalPath } from "../portalLinks";

/** A child's page: activities this season, attendance, personal data, documents and orders. */
export function ParentChildPage() {
	const { id = "" } = useParams();
	const athlete = usePortalData(() => fetchPortalAthlete(id), [id]);
	const attendance = usePortalData(() => fetchPortalAttendance(id), [id]);
	const orders = usePortalData(fetchPortalEquipmentOrders, []);
	const { reload: reloadMe } = useParentPortal();

	if (athlete.status !== "ready") {
		return (
			<div className="space-y-4">
				<BackButton to="/encarregado/filhos" label={t("parent.child.back")} />
				<Panel title="" status={athlete.status} onRetry={athlete.reload} />
			</div>
		);
	}
	const child = athlete.data;
	const refresh = () => {
		athlete.reload();
		reloadMe();
	};
	return (
		<div className="max-w-3xl space-y-4">
			<BackButton to="/encarregado/filhos" label={t("parent.child.back")} />
			<div className="flex items-center gap-4">
				<Avatar initial={initials(child.name)} photoUrl={child.photoUrl} alt="" size="md" />
				<PageHeader
					compact
					className="min-w-0 flex-1"
					title={child.name}
					subtitle={t("parent.child.bornOn", { date: formatDate(child.birthDate) })}
				/>
			</div>

			<ActivitiesSection child={child} onChanged={refresh} />
			{child.teams.length > 0 && (
				<LinkCard
					to="/encarregado/galeria"
					icon="photo_library"
					title={t("gallery.parent.linkTitle")}
					description={t("gallery.parent.linkDescription", {
						team: child.teams.map((team) => team.name).join(", "),
					})}
					action={t("gallery.parent.linkAction")}
				/>
			)}

			<DetailSection title={t("parent.child.attendance")}>
				{attendance.status === "ready" ? (
					<AttendanceSummary attendance={attendance.data} />
				) : (
					<Panel title="" status={attendance.status} onRetry={attendance.reload} />
				)}
			</DetailSection>

			<PersonalSection child={child} onChanged={refresh} />
			<DocumentsSection child={child} onChanged={refresh} />
			{orders.status === "ready" && (
				<EquipmentSection
					athleteId={child.id}
					orders={orders.data.filter((o) => o.athleteId === child.id)}
				/>
			)}
		</div>
	);
}

function ActivitiesSection({
	child,
	onChanged,
}: Readonly<{ child: PortalAthlete; onChanged: () => void }>) {
	const { me } = useParentPortal();
	const [showEarlier, setShowEarlier] = useState(false);
	const [cancelling, setCancelling] = useState<PortalEnrollment | null>(null);
	const [original, setOriginal] = useState<string | null>(null);
	const season = me.activeSeason;
	const current = child.enrollments.filter((e) => e.season === season);
	const earlier = child.enrollments.filter((e) => e.season !== season);
	const live = current.filter((e) => e.status === "ACTIVE" || e.status === "WAITLISTED");
	const originals = [
		...new Map(current.filter((e) => e.hasOriginal).map((e) => [e.submissionId, e])).values(),
	];
	return (
		<DetailSection
			title={
				season
					? t("parent.child.activities", { season })
					: t("parent.child.activities", { season: "" })
			}
			action={
				earlier.length > 0 ? (
					<button
						type="button"
						aria-expanded={showEarlier}
						onClick={() => setShowEarlier((v) => !v)}
						className="cursor-pointer text-sm font-medium text-primary hover:underline"
					>
						{showEarlier ? t("parent.child.hideEarlierSeasons") : t("parent.child.earlierSeasons")}
					</button>
				) : undefined
			}
		>
			<div className="space-y-3">
				{current.length === 0 && season && (
					<p className="text-sm text-text-light">{t("parent.child.activitiesEmpty", { season })}</p>
				)}
				{current.map((e) => (
					<EnrollmentCard
						key={e.id}
						enrollment={e}
						team={child.teams.find((tm) => e.activity === tm.activity)}
						actions={
							!child.archived && (e.status === "ACTIVE" || e.status === "WAITLISTED") ? (
								<div className="mt-3 flex gap-2">
									<Link
										to={addActivityPath(child.id)}
										className={buttonClasses("primary", "md", "flex-1")}
									>
										{t("parent.cancel.change")}
									</Link>
									<Button variant="destructive" className="flex-1" onClick={() => setCancelling(e)}>
										{t("parent.cancel.cancel")}
									</Button>
								</div>
							) : undefined
						}
					/>
				))}
				{child.monthlyTotal != null && current.length > 1 && (
					<p className="flex justify-between rounded-lg bg-bg-light px-3 py-2 text-sm">
						<span className="text-text-light">{t("parent.child.monthlyTotal")}</span>
						<span className="font-semibold text-on-surface">{money(child.monthlyTotal)}</span>
					</p>
				)}
				{season && (
					<Link
						to={current.length === 0 ? renewalPath(child.id) : addActivityPath(child.id)}
						className={buttonClasses(current.length === 0 ? "primary" : "outline", "md")}
					>
						{current.length === 0 ? t("parent.child.renew") : t("parent.child.addActivity")}
					</Link>
				)}
				{originals.map((e) => (
					<button
						key={e.submissionId}
						type="button"
						onClick={() => setOriginal(e.submissionId)}
						className="block min-h-11 cursor-pointer text-left text-sm text-on-surface-variant underline"
					>
						{t("parent.original.link", { date: formatDate(e.submittedAt) })}
					</button>
				))}
				{showEarlier && earlier.map((e) => <EnrollmentCard key={e.id} enrollment={e} showSeason />)}
			</div>
			{cancelling && (
				<CancelEnrollmentDialog
					enrollmentId={cancelling.id}
					activity={cancelling.activity}
					childName={child.name}
					isLast={live.length === 1}
					onClose={() => setCancelling(null)}
					onCancelled={() => {
						setCancelling(null);
						onChanged();
					}}
				/>
			)}
			{original && (
				<OriginalSubmissionDialog submissionId={original} onClose={() => setOriginal(null)} />
			)}
		</DetailSection>
	);
}

function EnrollmentCard({
	enrollment,
	team,
	showSeason = false,
	actions,
}: Readonly<{
	enrollment: PortalEnrollment;
	team?: PortalAthlete["teams"][number];
	showSeason?: boolean;
	actions?: ReactNode;
}>) {
	return (
		<article className="rounded-lg border border-border p-3">
			<div className="flex items-center justify-between gap-2">
				<h3 className="font-semibold text-on-surface">
					{enrollment.activity}
					{showSeason && (
						<span className="ml-2 text-xs font-normal text-text-light">{enrollment.season}</span>
					)}
				</h3>
				<StatusBadge kind="enrollment" status={enrollment.status} />
			</div>
			<dl className="mt-2 grid grid-cols-1 gap-x-3 gap-y-2 sm:grid-cols-2">
				{!team && enrollment.teamPending && (
					<DetailField label={t("parent.child.team")} value={t("parent.child.teamPending")} />
				)}
				{team && (
					<DetailField
						label={t("parent.child.team")}
						value={
							team.jerseyNumber
								? t("parent.child.teamWithNumber", { team: team.name, number: team.jerseyNumber })
								: team.name
						}
					/>
				)}
				<DetailField label={t("parent.child.monthlyFee")} value={money(enrollment.monthlyFee)} />
				{enrollment.schedule.length > 0 && (
					<DetailField
						label={t("parent.child.trainings")}
						value={scheduleLabel(enrollment.schedule)}
					/>
				)}
				<DetailField
					label={t("parent.child.since")}
					value={
						enrollment.cancelledAt
							? t("parent.child.cancelledOn", { date: formatDate(enrollment.cancelledAt) })
							: formatDate(enrollment.startDate)
					}
				/>
			</dl>
			{actions}
		</article>
	);
}

/** "Seg e Qua 18:15; Sex 17:15": the days of each start time, in the week's order. */
export function scheduleLabel(slots: readonly PortalScheduleSlot[]): string {
	const order = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
	const byTime = new Map<string, Set<string>>();
	for (const slot of slots) {
		const time = slot.startTime.slice(0, 5);
		byTime.set(time, (byTime.get(time) ?? new Set()).add(slot.weekday));
	}
	return [...byTime.entries()]
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([time, days]) => {
			const names = [...days]
				.sort((a, b) => order.indexOf(a) - order.indexOf(b))
				.map((d) => t(`data.weekdaysAbbr.${d as "MONDAY"}`));
			const joined =
				names.length > 1 ? `${names.slice(0, -1).join(", ")} e ${names.at(-1)}` : names[0];
			return `${joined} ${time}`;
		})
		.join("; ");
}

function PersonalSection({
	child,
	onChanged,
}: Readonly<{ child: PortalAthlete; onChanged: () => void }>) {
	const [editing, setEditing] = useState(false);
	const address = [child.address, [child.zipCode, child.city].filter(Boolean).join(" ")]
		.filter(Boolean)
		.join(", ");
	const height = child.measurements.height;
	const weight = child.measurements.weight;
	return (
		<DetailSection
			title={t("parent.child.personal")}
			onEdit={child.archived ? undefined : () => setEditing(true)}
		>
			{editing && (
				<ChildEditDialog
					child={child}
					onClose={() => setEditing(false)}
					onSaved={() => {
						setEditing(false);
						onChanged();
					}}
				/>
			)}
			<dl className="grid grid-cols-1 gap-x-3 gap-y-3 sm:grid-cols-2">
				<DetailField label={t("parent.child.nif")} value={child.nif ?? "—"} />
				<DetailField
					label={t("parent.child.schoolYear")}
					value={formatSchoolYear(child.schoolYear) || "—"}
				/>
				<DetailField label={t("parent.child.cc")} value={child.cc ?? "—"} />
				<DetailField
					label={t("parent.child.ccValidity")}
					value={formatDate(child.ccValidity) || "—"}
				/>
				<div className="sm:col-span-2">
					<DetailField label={t("parent.child.address")} value={address || "—"} />
				</div>
				{height && (
					<DetailField
						label={t("parent.child.height", { date: formatDate(height.measuredOn) })}
						value={`${height.value} cm`}
					/>
				)}
				{weight && (
					<DetailField
						label={t("parent.child.weight", { date: formatDate(weight.measuredOn) })}
						value={`${weight.value} kg`}
					/>
				)}
			</dl>
		</DetailSection>
	);
}

function DocumentsSection({
	child,
	onChanged,
}: Readonly<{ child: PortalAthlete; onChanged: () => void }>) {
	const [replacing, setReplacing] = useState<"PHOTO" | "CITIZEN_CARD" | null>(null);
	const [removing, setRemoving] = useState<PortalAthlete["documents"][number] | null>(null);
	const [removeBusy, setRemoveBusy] = useState(false);
	const [removeError, setRemoveError] = useState<string | null>(null);
	const documentOf = (type: string) => child.documents.find((d) => d.docType === type);
	const has = (type: string) => documentOf(type) !== undefined;
	const emdDate = formatDate(child.emd.expiresOn);
	const rows = [
		{
			docType: "PHOTO" as const,
			icon: ICONS.photo,
			label: t("parent.child.photo"),
			detail: has("PHOTO") ? t("parent.child.submitted") : t("parent.child.missing"),
		},
		{
			docType: "CITIZEN_CARD" as const,
			icon: ICONS.idCard,
			label: t("parent.child.ccDocument"),
			detail: child.ccValidity
				? t("parent.child.ccExpires", { date: formatDate(child.ccValidity) })
				: has("CITIZEN_CARD")
					? t("parent.child.submitted")
					: t("parent.child.missing"),
		},
	];
	return (
		<DetailSection title={t("parent.child.documents")}>
			<DocumentList>
				{rows.map((row) => (
					<DocumentRow
						key={row.label}
						icon={row.icon}
						title={row.label}
						detail={row.detail}
						hasFile={has(row.docType)}
						downloadHref={documentOf(row.docType)?.downloadUrl ?? undefined}
						onUpload={child.archived ? undefined : () => setReplacing(row.docType)}
						onDelete={
							child.archived
								? undefined
								: () => {
										setRemoveError(null);
										setRemoving(documentOf(row.docType) ?? null);
									}
						}
					/>
				))}
				{child.emd.applies && (
					<DocumentRow
						icon={ICONS.medicalExam}
						title={t("parent.child.emd")}
						detail={t("parent.child.emdBy")}
						badge={
							<StatusBadge
								kind="emd"
								status={child.emd.status}
								label={emdStatusLabel(child.emd.status, child.emd.expiresOn ? emdDate : null)}
							/>
						}
					/>
				)}
				<ConsentRow
					athleteId={child.id}
					childName={child.name}
					given={child.consents.image}
					at={child.consents.givenAt}
					editable={child.enrollments.length > 0}
					onChanged={onChanged}
				/>
			</DocumentList>
			{removing && (
				<ConfirmDialog
					open
					title={t("parent.child.removeDocumentTitle")}
					message={t("parent.child.removeDocumentMessage", {
						document:
							removing.docType === "PHOTO" ? t("parent.child.photo") : t("parent.child.ccDocument"),
						name: child.name,
					})}
					confirmLabel={t("common.delete")}
					loading={removeBusy}
					onCancel={() => setRemoving(null)}
					onConfirm={async () => {
						setRemoveBusy(true);
						try {
							await deletePortalDocument(child.id, removing.id);
							setRemoving(null);
							onChanged();
						} catch (err) {
							setRemoveError(err instanceof Error ? err.message : t("parent.common.loadError"));
						} finally {
							setRemoveBusy(false);
						}
					}}
				>
					{removeError && (
						<p role="alert" className="mt-2 text-sm text-status-danger-text">
							{removeError}
						</p>
					)}
				</ConfirmDialog>
			)}
			{replacing && (
				<DocumentReplaceDialog
					athleteId={child.id}
					childName={child.name}
					docType={replacing}
					onClose={() => setReplacing(null)}
					onSaved={() => {
						setReplacing(null);
						onChanged();
					}}
				/>
			)}
		</DetailSection>
	);
}

function EquipmentSection({
	athleteId,
	orders,
}: Readonly<{ athleteId: string; orders: readonly PortalEquipmentOrder[] }>) {
	return (
		<DetailSection
			title={t("parent.child.equipment")}
			action={
				<Link
					to={equipmentOrderPath(athleteId)}
					className="text-sm font-semibold text-primary hover:underline"
				>
					{t("parent.child.orderEquipment")}
				</Link>
			}
		>
			{orders.length === 0 ? (
				<EmptyState variant="section" message={t("parent.equipment.empty")} />
			) : (
				<ul className="divide-y divide-border">
					{orders.map((order) => (
						<li key={order.id} className="flex items-center gap-3 py-2.5">
							<span className="flex-1">
								<span className="block text-sm text-on-surface">
									{order.lines.map((l) => (l.size ? `${l.name}, ${l.size}` : l.name)).join("; ")}
								</span>
								<span className="block text-xs text-text-light">
									{t("parent.equipment.orderedOn", { date: formatDate(order.createdAt) })}
								</span>
							</span>
							<StatusBadge kind="equipmentOrder" status={order.status} />
						</li>
					))}
				</ul>
			)}
		</DetailSection>
	);
}
