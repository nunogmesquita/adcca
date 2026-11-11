import { type ReactNode, useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Button, ConfirmDialog } from "@/components/ui";
import { statusLabel } from "@/components/ui/status";
import { t } from "@/i18n";
import { AdminDetailPage } from "./AdminDetailPage";

// --- Generic enrollment type constraint ---

interface BaseEnrollment {
	childName: string;
	editionName: string;
	status: string;
	observations?: string | null;
}

// --- Config for the shell ---

interface EnrollmentDetailShellConfig<T extends BaseEnrollment> {
	/** Fetch the enrollment by id */
	fetchFn: (id: string) => Promise<T>;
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
}

interface EnrollmentDetailShellProps<T extends BaseEnrollment> {
	config: EnrollmentDetailShellConfig<T>;
	/** Render the detail sections. Receives the enrollment data and editing state. */
	children: (props: {
		enrollment: T;
		editing: boolean;
		editObservations: string;
		setEditObservations: (v: string) => void;
	}) => ReactNode;
	/** Called when entering edit mode — populate your custom form fields */
	onPopulateForm: (enrollment: T) => void;
	/** Called when saving — should return the updated enrollment or throw */
	onSave: (id: string) => Promise<T>;
}

export function EnrollmentDetailShell<T extends BaseEnrollment>({
	config,
	children,
	onPopulateForm,
	onSave,
}: Readonly<EnrollmentDetailShellProps<T>>) {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const [enrollment, setEnrollment] = useState<T | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [editing, setEditing] = useState(false);
	const [saving, setSaving] = useState(false);
	const [showCancel, setShowCancel] = useState(false);
	const [showDelete, setShowDelete] = useState(false);
	const [editObservations, setEditObservations] = useState("");

	const populateForm = useCallback(
		(e: T) => {
			setEditObservations(e.observations ?? "");
			onPopulateForm(e);
		},
		[onPopulateForm],
	);

	useEffect(() => {
		if (!id) return;
		setLoading(true);
		config
			.fetchFn(id)
			.then((data) => {
				setEnrollment(data);
				populateForm(data);
			})
			.catch((err) => setError(err.message))
			.finally(() => setLoading(false));
	}, [id, config, populateForm]);

	function handleEdit() {
		if (enrollment) populateForm(enrollment);
		setEditing(true);
	}

	function handleCancelEdit() {
		setEditing(false);
		if (enrollment) populateForm(enrollment);
	}

	async function handleSave() {
		if (!id) return;
		setSaving(true);
		setError(null);
		try {
			const updated = await onSave(id);
			setEnrollment(updated);
			setEditing(false);
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("common.errorActions.save") }),
			);
		} finally {
			setSaving(false);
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
				<p className="text-sm text-text-light">{t("common.loading")}</p>
			</div>
		);
	}

	if (!enrollment) {
		return (
			<div className="max-w-4xl">
				<p className="text-sm text-primary">{config.notFoundMessage}</p>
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
				subtitle={`${enrollment.editionName} · ${statusLabel("camp", enrollment.status)}`}
				editing={editing}
				onEdit={handleEdit}
				onCancelEdit={handleCancelEdit}
				onSave={handleSave}
				onDelete={() => setShowDelete(true)}
				saving={saving}
				menuActions={
					canCancel
						? [
								{
									key: "cancel",
									label: config.cancelButtonLabel,
									icon: "event_busy",
									variant: "danger",
									onSelect: () => setShowCancel(true),
								},
							]
						: []
				}
				extraActions={
					canCancel && !editing ? (
						<Button variant="danger" size="sm" onClick={() => setShowCancel(true)}>
							{config.cancelButtonLabel}
						</Button>
					) : undefined
				}
				error={error}
			>
				{children({ enrollment, editing, editObservations, setEditObservations })}
			</AdminDetailPage>

			{showCancel && (
				<ConfirmDialog
					open={showCancel}
					title={config.cancelDialogTitle}
					message={config.cancelDialogMessage}
					confirmLabel={config.cancelDialogConfirm}
					variant="danger"
					onConfirm={handleCancelEnrollment}
					onCancel={() => setShowCancel(false)}
				/>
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
