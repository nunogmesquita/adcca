import { useCallback, useEffect, useState } from "react";
import {
	type CoachPayment,
	createCoachPayment,
	deleteCoachPayment,
	fetchCoachPayments,
	updateCoachPayment,
} from "@/api/coachPayments";
import { DateInput } from "@/components/form/DateInput";
import { Badge, Button, ConfirmDialog, Dialog, DialogFooter, EmptyState } from "@/components/ui";
import { formatDate } from "@/features/admin/equipment/equipmentOrders.utils";
import { DetailSection } from "@/features/admin/shared/DetailSection";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";

interface CoachPaymentsSectionProps {
	coachId: string;
}

interface PaymentForm {
	description: string;
	amount: string;
	date: string;
	isRecurring: boolean;
}

function emptyForm(): PaymentForm {
	return { description: "", amount: "", date: todayIso(), isRecurring: false };
}

export function CoachPaymentsSection({ coachId }: Readonly<CoachPaymentsSectionProps>) {
	const [payments, setPayments] = useState<CoachPayment[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	const [showForm, setShowForm] = useState(false);
	const [editing, setEditing] = useState<CoachPayment | null>(null);
	const [form, setForm] = useState<PaymentForm>(emptyForm());
	const [saving, setSaving] = useState(false);

	const [toDelete, setToDelete] = useState<CoachPayment | null>(null);
	const [deleting, setDeleting] = useState(false);

	const load = useCallback(() => {
		setLoading(true);
		fetchCoachPayments(coachId)
			.then(setPayments)
			.catch(() => setError(t("admin.coaches.payments.errorLoading")))
			.finally(() => setLoading(false));
	}, [coachId]);

	useEffect(() => {
		load();
	}, [load]);

	function openAdd() {
		setEditing(null);
		setForm(emptyForm());
		setError(null);
		setShowForm(true);
	}

	function openEdit(p: CoachPayment) {
		setEditing(p);
		setForm({
			description: p.description,
			amount: String(p.amount),
			date: p.date,
			isRecurring: p.isRecurring,
		});
		setError(null);
		setShowForm(true);
	}

	async function handleSave() {
		const amount = Number(form.amount);
		if (!form.description.trim() || !(amount > 0) || !form.date) {
			setError(t("admin.coaches.payments.errorSave"));
			return;
		}
		setSaving(true);
		setError(null);
		try {
			if (editing) {
				await updateCoachPayment(coachId, editing.id, {
					description: form.description.trim(),
					amount,
					date: form.date,
				});
			} else {
				await createCoachPayment(coachId, {
					description: form.description.trim(),
					amount,
					date: form.date,
					isRecurring: form.isRecurring,
				});
			}
			setShowForm(false);
			load();
		} catch (err) {
			setError(err instanceof Error ? err.message : t("admin.coaches.payments.errorSave"));
		} finally {
			setSaving(false);
		}
	}

	async function handleDelete() {
		if (!toDelete) return;
		setDeleting(true);
		try {
			await deleteCoachPayment(coachId, toDelete.id);
			setToDelete(null);
			load();
		} catch (err) {
			setError(err instanceof Error ? err.message : t("admin.coaches.payments.errorDelete"));
		} finally {
			setDeleting(false);
		}
	}

	if (loading) {
		return (
			<DetailSection title={t("admin.coaches.sections.payments")}>
				<p className="text-sm text-text-light">{t("admin.coaches.payments.loading")}</p>
			</DetailSection>
		);
	}

	return (
		<DetailSection
			title={t("admin.coaches.sections.payments")}
			action={
				<Button size="sm" onClick={openAdd}>
					{t("admin.coaches.payments.addExtra")}
				</Button>
			}
		>
			{error && <p className="mb-4 text-sm text-status-danger-text">{error}</p>}

			{payments.length === 0 ? (
				<EmptyState message={t("admin.coaches.payments.empty")} />
			) : (
				<div className="space-y-2">
					{payments.map((p) => (
						<div
							key={p.id}
							className="flex flex-col gap-2 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between"
						>
							<div className="min-w-0 space-y-1">
								<div className="flex flex-wrap items-center gap-2">
									<span className="text-sm font-medium text-on-surface">{p.description}</span>
									<Badge variant={p.kind === "REGULAR" ? "primary" : "amber"}>
										{p.kind === "REGULAR"
											? t("admin.coaches.payments.kindRegular")
											: t("admin.coaches.payments.kindExtra")}
									</Badge>
								</div>
								<span className="text-xs text-text-light">{formatDate(p.date)}</span>
							</div>
							<div className="flex items-center gap-3">
								<span className="mr-auto text-sm font-semibold text-on-surface sm:mr-0">
									{t("common.currency.eurPrefix", { amount: p.amount.toFixed(2) })}
								</span>
								<button
									type="button"
									onClick={() => openEdit(p)}
									className="text-xs font-medium text-primary hover:underline cursor-pointer"
								>
									{t("admin.coaches.payments.edit")}
								</button>
								<button
									type="button"
									onClick={() => setToDelete(p)}
									className="text-xs font-medium text-status-danger-text hover:underline cursor-pointer"
								>
									{t("admin.coaches.payments.delete")}
								</button>
							</div>
						</div>
					))}
				</div>
			)}

			<Dialog
				open={showForm}
				onClose={() => setShowForm(false)}
				title={
					editing ? t("admin.coaches.payments.editTitle") : t("admin.coaches.payments.addTitle")
				}
			>
				<div className="space-y-3">
					<label className="block text-xs font-medium text-text-muted">
						{t("admin.coaches.payments.descriptionLabel")}
						<input
							type="text"
							className="mt-1 block w-full rounded border border-border bg-surface px-3 py-1.5 text-sm text-on-surface focus:border-on-surface focus:outline-none"
							value={form.description}
							onChange={(e) => setForm({ ...form, description: e.target.value })}
							placeholder={t("admin.coaches.payments.descriptionPlaceholder")}
						/>
					</label>
					<label className="block text-xs font-medium text-text-muted">
						{t("admin.coaches.payments.amountLabel")}
						<input
							type="number"
							step="0.01"
							min="0"
							className="mt-1 block w-full rounded border border-border bg-surface px-3 py-1.5 text-sm text-on-surface focus:border-on-surface focus:outline-none"
							value={form.amount}
							onChange={(e) => setForm({ ...form, amount: e.target.value })}
							placeholder={t("admin.coaches.payments.amountPlaceholder")}
						/>
					</label>
					<label className="block text-xs font-medium text-text-muted">
						{t("admin.coaches.payments.dateLabel")}
						<DateInput
							className="mt-1 block w-full rounded border border-border bg-surface px-3 py-1.5 text-sm text-on-surface focus:border-on-surface focus:outline-none"
							value={form.date}
							onChange={(e) => setForm({ ...form, date: e.target.value })}
						/>
					</label>
					{!editing && (
						<label className="flex items-center gap-2 text-xs font-medium text-text-muted">
							<input
								type="checkbox"
								checked={form.isRecurring}
								onChange={(e) => setForm({ ...form, isRecurring: e.target.checked })}
							/>
							{t("admin.coaches.payments.recurringLabel")}
						</label>
					)}
				</div>
				<DialogFooter>
					<Button variant="outline" onClick={() => setShowForm(false)} disabled={saving}>
						{t("common.cancel")}
					</Button>
					<Button
						onClick={handleSave}
						loading={saving}
						loadingText={t("admin.coaches.payments.saving")}
					>
						{t("admin.coaches.payments.save")}
					</Button>
				</DialogFooter>
			</Dialog>

			<ConfirmDialog
				open={toDelete != null}
				title={t("admin.coaches.payments.deleteTitle")}
				message={
					toDelete?.isRecurring
						? t("admin.coaches.payments.deleteRecurringMessage")
						: t("admin.coaches.payments.deleteMessage")
				}
				loading={deleting}
				onConfirm={handleDelete}
				onCancel={() => setToDelete(null)}
			/>
		</DetailSection>
	);
}
