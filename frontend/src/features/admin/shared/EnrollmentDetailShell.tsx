import { type ReactNode, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { TextAreaField } from "@/components/form";
import {
	Button,
	ConfirmDialog,
	DetailSection,
	EditDialog,
	EmptyState,
	LoadError,
	LoadingState,
	useSectionEdit,
} from "@/components/ui";
import { campStatus, statusLabel } from "@/components/ui/status";
import { t } from "@/i18n";
import { AdminDetailPage } from "./AdminDetailPage";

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
	/** Not found error message */
	notFoundMessage: string;
	/** Title of the observations section */
	observationsTitle: string;
	/** What cancelling would do (e.g. to the payments), shown in the cancel dialog. */
	cancelPreview?: (id: string) => Promise<ReactNode>;
}

/** What a page's sections get to edit the enrollment, one section at a time. */
export interface EnrollmentSectionProps<T, R> {
	enrollment: T;
	/** Saves the section's fields over the rest of the enrollment; resolves true when it worked. */
	saveSection: (changes: Partial<R>) => Promise<boolean>;
	/** Why the last save failed, for the open EditDialog. */
	sectionError: string | null;
	clearSectionError: () => void;
	/** Shows the enrollment a section's own request returned (e.g. after a change of days). */
	replaceEnrollment: (enrollment: T) => void;
}

interface EnrollmentDetailShellProps<T extends BaseEnrollment, R extends BaseUpdateRequest> {
	config: EnrollmentDetailShellConfig<T, R>;
	/** Renders the page's own sections; the shell adds the observations section after them. */
	children: (props: EnrollmentSectionProps<T, R>) => ReactNode;
}

export function EnrollmentDetailShell<T extends BaseEnrollment, R extends BaseUpdateRequest>({
	config,
	children,
}: Readonly<EnrollmentDetailShellProps<T, R>>) {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const [enrollment, setEnrollment] = useState<T | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [sectionError, setSectionError] = useState<string | null>(null);
	const [showCancel, setShowCancel] = useState(false);
	const [showDelete, setShowDelete] = useState(false);
	const [cancelDetails, setCancelDetails] = useState<ReactNode>(null);
	const observations = useSectionEdit(enrollment?.observations ?? "");

	const [loadFailed, setLoadFailed] = useState(false);
	const [attempt, setAttempt] = useState(0);

	// biome-ignore lint/correctness/useExhaustiveDependencies: attempt re-runs the load
	useEffect(() => {
		if (!id) return;
		setLoading(true);
		setLoadFailed(false);
		config
			.fetchFn(id)
			.then(setEnrollment)
			.catch((err) => {
				// A failed load (network, 500) is not "not found": say so and offer a retry.
				setLoadFailed(true);
				setError(err instanceof Error ? err.message : null);
			})
			.finally(() => setLoading(false));
	}, [id, config, attempt]);

	async function saveSection(changes: Partial<R>): Promise<boolean> {
		if (!id || !enrollment) return false;
		setSectionError(null);
		try {
			setEnrollment(await config.updateFn(id, { ...config.toRequest(enrollment), ...changes }));
			return true;
		} catch (err) {
			setSectionError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("common.errorActions.save") }),
			);
			return false;
		}
	}

	function openCancel() {
		setCancelDetails(null);
		setShowCancel(true);
		if (id && config.cancelPreview) {
			config
				.cancelPreview(id)
				.then(setCancelDetails)
				.catch(() => setCancelDetails(null));
		}
	}

	async function handleCancelEnrollment() {
		if (!id) return;
		try {
			const updated = await config.cancelFn(id);
			setEnrollment(updated);
			setShowCancel(false);
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("common.errorActions.cancel") }),
			);
		}
	}

	async function handleDelete() {
		if (!id) return;
		try {
			await config.deleteFn(id);
			navigate(config.backPath);
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("common.errorActions.delete") }),
			);
		}
	}

	if (loading) {
		return (
			<div className="max-w-4xl">
				<LoadingState />
			</div>
		);
	}

	if (!enrollment) {
		return (
			<div className="max-w-4xl">
				{loadFailed ? (
					<LoadError onRetry={() => setAttempt((n) => n + 1)} />
				) : (
					<p className="text-sm text-primary">{config.notFoundMessage}</p>
				)}
			</div>
		);
	}

	const canCancel = enrollment.status !== "CANCELLED";

	return (
		<>
			<AdminDetailPage
				backLabel={config.backLabel}
				onBack={() => navigate(config.backPath)}
				title={enrollment.childName}
				subtitle={`${enrollment.editionName} · ${statusLabel("camp", campStatus(enrollment))}`}
				onDelete={() => setShowDelete(true)}
				menuActions={
					canCancel
						? [
								{
									key: "cancel",
									label: config.cancelButtonLabel,
									icon: "event_busy",
									variant: "danger",
									onSelect: openCancel,
								},
							]
						: []
				}
				extraActions={
					canCancel ? (
						<Button variant="danger" size="sm" onClick={openCancel}>
							{config.cancelButtonLabel}
						</Button>
					) : undefined
				}
				error={error}
			>
				{children({
					enrollment,
					saveSection,
					sectionError,
					clearSectionError: () => setSectionError(null),
					replaceEnrollment: setEnrollment,
				})}

				<DetailSection title={config.observationsTitle} onEdit={observations.open}>
					{enrollment.observations ? (
						<p className="text-sm text-on-surface whitespace-pre-wrap">{enrollment.observations}</p>
					) : (
						<EmptyState variant="section" message={t("common.noObservations")} />
					)}
				</DetailSection>
			</AdminDetailPage>

			<EditDialog
				open={observations.isOpen}
				title={t("common.editSection", { section: config.observationsTitle.toLowerCase() })}
				dirty={observations.dirty}
				error={sectionError}
				onSave={() => saveSection({ observations: observations.draft ?? "" } as Partial<R>)}
				onClose={() => {
					observations.close();
					setSectionError(null);
				}}
			>
				{observations.draft !== null && (
					<TextAreaField
						label={config.observationsTitle}
						value={observations.draft}
						onChange={observations.setDraft}
						rows={4}
					/>
				)}
			</EditDialog>

			{showCancel && (
				<ConfirmDialog
					open={showCancel}
					title={config.cancelDialogTitle}
					message={config.cancelDialogMessage}
					confirmLabel={config.cancelDialogConfirm}
					variant="danger"
					onConfirm={handleCancelEnrollment}
					onCancel={() => setShowCancel(false)}
				>
					{cancelDetails}
				</ConfirmDialog>
			)}

			{showDelete && (
				<ConfirmDialog
					open={showDelete}
					title={config.deleteDialogTitle}
					message={config.deleteDialogMessage}
					confirmLabel={config.deleteDialogConfirm}
					variant="danger"
					onConfirm={handleDelete}
					onCancel={() => setShowDelete(false)}
				/>
			)}
		</>
	);
}
