import { type ReactNode, useState } from "react";
import { Link, useParams } from "react-router";
import type { DocumentInfo } from "@/api/documents";
import {
	fetchPortalAthlete,
	fetchPortalAttendance,
	fetchPortalEquipmentOrders,
	type PortalAthlete,
	type PortalEnrollment,
	type PortalEquipmentOrder,
	type PortalScheduleSlot,
} from "@/api/parentPortal";
import { DocumentUpload } from "@/components/DocumentUpload";
import {
	Alert,
	Avatar,
	BackLink,
	Button,
	DocumentList,
	DocumentRow,
	EmptyState,
	ICONS,
	Icon,
	LinkCard,
	LoadError,
	LoadingState,
	PageHeader,
} from "@/components/ui";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { DetailField } from "@/components/ui/DetailField";
import { DetailSection } from "@/components/ui/DetailSection";
import { ListRow, RowList } from "@/components/ui/ListRow";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { emdStatusLabel } from "@/components/ui/status";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { idDocumentLabel } from "@/utils/idDocuments";
import { initials } from "@/utils/initials";
import { money } from "@/utils/money";
import { formatSchoolYear } from "@/utils/schoolYear";
import { AttendanceSummary } from "../components/AttendanceSummary";
import { CancelEnrollmentDialog } from "../components/CancelEnrollmentDialog";
import { ChildEditDialog } from "../components/ChildEditDialog";
import { ConsentRow } from "../components/ConsentRow";
import { isMainGuardian } from "../guardianRole";
import { usePortalData } from "../hooks/usePortalData";
import { useParentPortal } from "../layout/ParentPortalContext";
import { portalDocumentSource } from "../portalDocumentSource";
import { addActivityPath, childPath, equipmentOrderPath, renewalPath } from "../portalLinks";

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
				<BackLink to="/encarregado/filhos">{t("parent.child.back")}</BackLink>
				{athlete.status === "loading" ? <LoadingState /> : <LoadError onRetry={athlete.reload} />}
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
			<BackLink to="/encarregado/filhos">{t("parent.child.back")}</BackLink>
			<div className="flex items-center gap-4">
				<Avatar initial={initials(child.name)} photoUrl={child.photoUrl} alt="" size="md" />
				<PageHeader
					compact
					className="min-w-0 flex-1"
					title={child.name}
					subtitle={t("parent.child.bornOn", { date: formatDate(child.birthDate) })}
				/>
			</div>

			{isMainGuardian(child) ? (
				(child.coGuardians?.length ?? 0) > 0 && (
					<p className="text-sm text-text-light">
						{t("parent.child.coGuardians", { names: child.coGuardians?.join(", ") ?? "" })}
					</p>
				)
			) : (
				<Alert tone="info">{t("parent.child.coGuardianNote", { name: child.name })}</Alert>
			)}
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
				) : attendance.status === "loading" ? (
					<LoadingState />
				) : (
					<LoadError onRetry={attendance.reload} />
				)}
			</DetailSection>

			<PersonalSection child={child} onChanged={refresh} />
			<DocumentsSection child={child} onChanged={refresh} />
			{(child.siblings?.length ?? 0) > 0 && <SiblingsSection siblings={child.siblings ?? []} />}
			{orders.status === "ready" && (
				<EquipmentSection
					athleteId={child.id}
					canOrder={isMainGuardian(child)}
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
	const season = me.activeSeason;
	const current = child.enrollments.filter((e) => e.season === season);
	const earlier = child.enrollments.filter((e) => e.season !== season);
	const live = current.filter((e) => e.status === "ACTIVE" || e.status === "WAITLISTED");
	// Changing, cancelling and renewing bill the main guardian: a co-guardian only follows.
	const main = isMainGuardian(child);
	return (
		<DetailSection
			title={
				season
					? t("parent.child.activities", { season })
					: t("parent.child.activities", { season: "" })
			}
			action={
				earlier.length > 0 ? (
					<Button
						aria-expanded={showEarlier}
						onClick={() => setShowEarlier((v) => !v)}
						variant="link"
						size="md"
					>
						{showEarlier ? t("parent.child.hideEarlierSeasons") : t("parent.child.earlierSeasons")}
					</Button>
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
							main && !child.archived && (e.status === "ACTIVE" || e.status === "WAITLISTED") ? (
								<div className="mt-3 flex gap-2">
									<ButtonLink to={addActivityPath(child.id)} variant="primary" className="flex-1">
										{t("parent.cancel.change")}
									</ButtonLink>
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
				{season && main && (
					<ButtonLink
						to={current.length === 0 ? renewalPath(child.id) : addActivityPath(child.id)}
						variant={current.length === 0 ? "primary" : "outline"}
					>
						{current.length === 0 ? t("parent.child.renew") : t("parent.child.addActivity")}
					</ButtonLink>
				)}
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
				<DetailField
					label={t("components.idDocument.typeLabel")}
					value={idDocumentLabel(child.idDocumentType)}
				/>
				<DetailField label={t("components.idDocument.numberLabel")} value={child.cc ?? "—"} />
				<DetailField
					label={t("components.idDocument.validityShort")}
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
	const source = portalDocumentSource(child.id);
	const documentOf = (type: "PHOTO" | "CITIZEN_CARD"): DocumentInfo | null => {
		const doc = child.documents.find((d) => d.docType === type);
		return doc
			? {
					id: doc.id,
					entityType: "ATHLETE",
					entityId: child.id,
					docType: doc.docType,
					fileName: doc.fileName ?? "",
					contentType: doc.contentType ?? "",
					fileSize: null,
					downloadUrl: doc.downloadUrl,
					uploadedAt: doc.uploadedAt,
				}
			: null;
	};
	const emdDate = formatDate(child.emd.expiresOn);
	return (
		<DetailSection title={t("parent.child.documents")}>
			<DocumentList>
				{/* The same rows as the admin's athlete record: file name, date, photo preview. */}
				<DocumentUpload
					entityType="ATHLETE"
					entityId={child.id}
					docType="PHOTO"
					icon={ICONS.photo}
					label={t("parent.child.photo")}
					currentDocument={documentOf("PHOTO")}
					source={source}
					disabled={child.archived}
					onUploadComplete={onChanged}
					onDelete={onChanged}
				/>
				<DocumentUpload
					entityType="ATHLETE"
					entityId={child.id}
					docType="CITIZEN_CARD"
					icon={ICONS.idCard}
					label={t("parent.child.ccDocument")}
					currentDocument={documentOf("CITIZEN_CARD")}
					extraDetail={
						child.ccValidity
							? t("parent.child.ccExpires", { date: formatDate(child.ccValidity) })
							: undefined
					}
					cardValidity="required"
					source={source}
					disabled={child.archived}
					onUploadComplete={onChanged}
					onDelete={onChanged}
				/>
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
					editable={!child.archived}
					onChanged={onChanged}
				/>
			</DocumentList>
		</DetailSection>
	);
}

function EquipmentSection({
	athleteId,
	canOrder,
	orders,
}: Readonly<{ athleteId: string; canOrder: boolean; orders: readonly PortalEquipmentOrder[] }>) {
	return (
		<DetailSection
			title={t("parent.child.equipment")}
			action={
				canOrder ? (
					<ButtonLink to={equipmentOrderPath(athleteId)} variant="link">
						{t("parent.child.orderEquipment")}
					</ButtonLink>
				) : undefined
			}
		>
			{orders.length === 0 ? (
				<EmptyState variant="section" message={t("parent.equipment.empty")} />
			) : (
				<RowList variant="plain">
					{orders.map((order) => (
						<ListRow
							key={order.id}
							title={order.lines.map((l) => (l.size ? `${l.name}, ${l.size}` : l.name)).join("; ")}
							subtitle={t("parent.equipment.orderedOn", { date: formatDate(order.createdAt) })}
							end={<StatusBadge kind="equipmentOrder" status={order.status} />}
						/>
					))}
				</RowList>
			)}
		</DetailSection>
	);
}

/** The child's brothers and sisters, each opening their own page; the same cards as on the admin record. */
function SiblingsSection({
	siblings,
}: Readonly<{ siblings: NonNullable<PortalAthlete["siblings"]> }>) {
	return (
		<DetailSection title={t("parent.child.siblings")} count={siblings.length}>
			<ul className="grid gap-2 sm:grid-cols-2">
				{siblings.map((sibling) => (
					<li key={sibling.id}>
						<Link
							to={childPath(sibling.id)}
							className="flex min-h-14 items-center gap-3 rounded-lg border border-border p-3 transition hover:border-primary/40 hover:bg-bg-light focus-visible:outline-2 focus-visible:outline-primary"
						>
							<Avatar
								initial={initials(sibling.name)}
								photoUrl={sibling.photoUrl}
								alt=""
								size="sm"
							/>
							<span className="min-w-0 flex-1 truncate text-sm font-medium text-on-surface">
								{sibling.name}
							</span>
							<Icon name="chevron_right" className="text-text-light" />
						</Link>
					</li>
				))}
			</ul>
		</DetailSection>
	);
}
