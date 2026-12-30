import { type ReactNode, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { TextAreaField } from "@/components/form";
import {
	Button,
	ConfirmDialog,
	DetailSection,
	EmptyState,
	editTitle,
	LoadError,
	LoadingState,
	SectionEditDialog,
	useSectionEdit,
} from "@/components/ui";
import { campStatus, statusLabel } from "@/components/ui/status";
import { useAction } from "@/hooks/useAction";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { AdminDetailPage } from "./AdminDetailPage";
import { AdminPageLoad } from "./AdminPageLoad";

// --- Generic enrollment type constraint ---

interface BaseEnrollment {
	childName: string;
	editionName: string;
	status: string;
	waitlisted: boolean;
	observations?: string | null;
}

interface BaseUpdateRequest {
	observations?: string;
}

// --- Config for the shell ---

interface EnrollmentDetailShellConfig<T extends BaseEnrollment, R extends BaseUpdateRequest> {
	/** Fetch the enrollment by id */
	fetchFn: (id: string) => Promise<T>;
	/** Save the enrollment; the request always carries every editable field. */
	updateFn: (id: string, request: R) => Promise<T>;
	/** The update request that keeps the enrollment as it is; a section overrides its own fields. */
	toRequest: (enrollment: T) => R;
	/** Cancel the enrollment (set status to CANCELLED) */
	cancelFn: (id: string) => Promise<T>;
	/** Delete the enrollment permanently */
	deleteFn: (id: string) => Promise<void>;
	/** Path to navigate back to (e.g., "/admin/colonias") */
	backPath: string;
	/** Label for the back button */
	backLabel: string;
	/** Label for the cancel enrollment button */
	cancelButtonLabel: string;
	/** ConfirmDialog labels for cancel action */
	cancelDialogTitle: string;
	cancelDialogMessage: string;
	cancelDialogConfirm: string;
	/** ConfirmDialog labels for delete action */
	deleteDialogTitle: string;
	deleteDialogMessage: string;
	deleteDialogConfirm: string;
	/** Title of the observations section */
	observationsTitle: string;
	/** What cancelling would do (e.g. to the payments), shown in the cancel dialog. */
	cancelPreview?: (id: string) => Promise<ReactNode>;
}

/** What a page's sections get to edit the enrollment, one section at a time. */
export interface EnrollmentSectionProps<T, R> {
	enrollment: T;
	/** Saves the section's fields over the rest of the enrollment. */
	saveSection: (changes: Partial<R>) => Promise<void>;
	/** Shows the enrollment a section's own request returned (e.g. after a change of days). */
	replaceEnrollment: (enrollment: T) => void;
}

interface EnrollmentDetailShellProps<T extends BaseEnrollment, R extends BaseUpdateRequest> {
	config: EnrollmentDetailShellConfig<T, R>;
	/** Renders the page's own sections; the shell adds the observations section after them. */
	children: (props: EnrollmentSectionProps<T, R>) => ReactNode;
}

/** The page of a camp booking: its sections, edited one at a time, and cancelling or deleting it. */
export function EnrollmentDetailShell<T extends BaseEnrollment, R extends BaseUpdateRequest>({
	config,
	children,
}: Readonly<EnrollmentDetailShellProps<T, R>>) {
	const { id = "" } = useParams<{ id: string }>();
	const booking = useAsync(() => config.fetchFn(id), [id, config]);

	if (booking.status !== "ready") return <AdminPageLoad load={booking} />;
	return (
		<EnrollmentDetail id={id} enrollment={booking.data} onChange={booking.setData} config={config}>
			{children}
		</EnrollmentDetail>
	);
}

interface EnrollmentDetailProps<T extends BaseEnrollment, R extends BaseUpdateRequest>
	extends EnrollmentDetailShellProps<T, R> {
	id: string;
	enrollment: T;
	onChange: (enrollment: T) => void;
}

function EnrollmentDetail<T extends BaseEnrollment, R extends BaseUpdateRequest>({
	id,
	enrollment,
	onChange,
	config,
	children,
}: Readonly<EnrollmentDetailProps<T, R>>) {
	const navigate = useNavigate();
	const [asking, setAsking] = useState<"cancel" | "delete" | null>(null);
	const action = useAction();
	const observations = useSectionEdit(enrollment.observations ?? "");
	const { cancelPreview } = config;

	async function saveSection(changes: Partial<R>) {
		onChange(await config.updateFn(id, { ...config.toRequest(enrollment), ...changes }));
	}

	async function cancelEnrollment() {
		await action.run(
			async () => onChange(await config.cancelFn(id)),
			t("common.errorGeneric", { action: t("common.errorActions.cancel") }),
		);
		setAsking(null);
	}

	async function deleteEnrollment() {
		const deleted = await action.run(
			() => config.deleteFn(id),
			t("common.errorGeneric", { action: t("common.errorActions.delete") }),
		);
		if (deleted) navigate(config.backPath);
		else setAsking(null);
	}

	const canCancel = enrollment.status !== "CANCELLED";

	return (
		<>
			<AdminDetailPage
				backLabel={config.backLabel}
				onBack={() => navigate(config.backPath)}
				title={enrollment.childName}
				subtitle={`${enrollment.editionName} · ${statusLabel("camp", campStatus(enrollment))}`}
				onDelete={() => setAsking("delete")}
				menuActions={
					canCancel
						? [
								{
									key: "cancel",
									label: config.cancelButtonLabel,
									icon: "event_busy",
									variant: "danger",
									onSelect: () => setAsking("cancel"),
								},
							]
						: []
				}
				extraActions={
					canCancel ? (
						<Button variant="danger" size="sm" onClick={() => setAsking("cancel")}>
							{config.cancelButtonLabel}
						</Button>
					) : undefined
				}
				error={action.error}
			>
				{children({ enrollment, saveSection, replaceEnrollment: onChange })}

				<DetailSection title={config.observationsTitle} onEdit={observations.open}>
					{enrollment.observations ? (
						<p className="text-sm text-on-surface whitespace-pre-wrap">{enrollment.observations}</p>
					) : (
						<EmptyState variant="section" message={t("common.noObservations")} />
					)}
				</DetailSection>
			</AdminDetailPage>

			<SectionEditDialog
				edit={observations}
				title={editTitle(config.observationsTitle)}
				onSave={(draft) => saveSection({ observations: draft } as Partial<R>)}
			>
				{(draft, setDraft) => (
					<TextAreaField
						label={config.observationsTitle}
						value={draft}
						onChange={setDraft}
						rows={4}
					/>
				)}
			</SectionEditDialog>

			<ConfirmDialog
				open={asking === "cancel"}
				title={config.cancelDialogTitle}
				message={config.cancelDialogMessage}
				confirmLabel={config.cancelDialogConfirm}
				loading={action.busy}
				onConfirm={cancelEnrollment}
				onCancel={() => setAsking(null)}
			>
				{cancelPreview && <CancelPreview load={() => cancelPreview(id)} />}
			</ConfirmDialog>
			<ConfirmDialog
				open={asking === "delete"}
				title={config.deleteDialogTitle}
				message={config.deleteDialogMessage}
				confirmLabel={config.deleteDialogConfirm}
				loading={action.busy}
				onConfirm={deleteEnrollment}
				onCancel={() => setAsking(null)}
			/>
		</>
	);
}

/** What cancelling would do; when it can't be worked out, it says so and offers to try again. */
function CancelPreview({ load }: Readonly<{ load: () => Promise<ReactNode> }>) {
	const preview = useAsync(load, []);

	if (preview.status === "loading") return <LoadingState />;
	if (preview.status === "error") return <LoadError onRetry={preview.reload} className="mt-3" />;
	return preview.data;
}
