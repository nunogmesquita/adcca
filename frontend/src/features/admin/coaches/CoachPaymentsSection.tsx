import { useState } from "react";
import { type CoachPayment, deleteCoachPayment, fetchCoachPayments } from "@/api/coachPayments";
import {
	Alert,
	Badge,
	Button,
	ConfirmDialog,
	EmptyState,
	LoadError,
	LoadingState,
} from "@/components/ui";
import { DetailSection } from "@/components/ui/DetailSection";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { errorMessage } from "@/utils/errorMessage";
import { money } from "@/utils/money";
import { CoachPaymentDialog } from "./components/CoachPaymentDialog";

interface CoachPaymentsSectionProps {
	coachId: string;
}

export function CoachPaymentsSection({ coachId }: Readonly<CoachPaymentsSectionProps>) {
	const {
		data: payments,
		status,
		error: loadError,
		reload,
	} = useAsync(() => fetchCoachPayments(coachId), [coachId]);
	const [editing, setEditing] = useState<CoachPayment | "new" | null>(null);
	const [toDelete, setToDelete] = useState<CoachPayment | null>(null);
	const [error, setError] = useState<string | null>(null);

	async function remove(payment: CoachPayment) {
		setToDelete(null);
		setError(null);
		try {
			await deleteCoachPayment(coachId, payment.id);
			reload();
		} catch (err) {
			setError(errorMessage(err, t("admin.coaches.payments.errorDelete")));
		}
	}

	return (
		<DetailSection
			title={t("admin.coaches.sections.payments")}
			action={
				<Button size="sm" onClick={() => setEditing("new")}>
					{t("admin.coaches.payments.addExtra")}
				</Button>
			}
		>
			{error && <Alert className="mb-4">{error}</Alert>}

			{status === "loading" && <LoadingState />}
			{status === "error" && (
				<LoadError
					message={errorMessage(loadError, t("admin.coaches.payments.errorLoading"))}
					onRetry={reload}
				/>
			)}
			{payments?.length === 0 && (
				<EmptyState variant="section" message={t("admin.coaches.payments.empty")} />
			)}
			{payments && payments.length > 0 && (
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
								<span className="text-xs text-text-light">{formatDate(p.date, "—")}</span>
							</div>
							<div className="flex items-center gap-3">
								<span className="mr-auto text-sm font-semibold text-on-surface sm:mr-0">
									{money(p.amount)}
								</span>
								<Button onClick={() => setEditing(p)} variant="link" size="sm">
									{t("admin.coaches.payments.edit")}
								</Button>
								<Button onClick={() => setToDelete(p)} variant="linkDanger" size="sm">
									{t("admin.coaches.payments.delete")}
								</Button>
							</div>
						</div>
					))}
				</div>
			)}

			{editing && (
				<CoachPaymentDialog
					coachId={coachId}
					payment={editing === "new" ? null : editing}
					onSaved={() => {
						setEditing(null);
						reload();
					}}
					onClose={() => setEditing(null)}
				/>
			)}

			<ConfirmDialog
				open={toDelete != null}
				title={t("admin.coaches.payments.deleteTitle")}
				message={
					toDelete?.isRecurring
						? t("admin.coaches.payments.deleteRecurringMessage")
						: t("admin.coaches.payments.deleteMessage")
				}
				onConfirm={() => toDelete && remove(toDelete)}
				onCancel={() => setToDelete(null)}
			/>
		</DetailSection>
	);
}
