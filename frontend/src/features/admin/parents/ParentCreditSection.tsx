import { useState } from "react";
import { addParentCredit, fetchParentBalance } from "@/api/credits";
import { Field } from "@/components/form";
import { Button, FormDialog, LoadError, LoadingState } from "@/components/ui";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { money } from "@/utils/money";

interface ParentCreditSectionProps {
	parentId: string;
}

export function ParentCreditSection({ parentId }: Readonly<ParentCreditSectionProps>) {
	const {
		data: balance,
		status,
		reload,
	} = useAsync(() => fetchParentBalance(parentId), [parentId]);
	const [adding, setAdding] = useState(false);

	if (status === "loading") return <LoadingState />;
	if (!balance) {
		return <LoadError message={t("admin.parents.credits.errorLoading")} onRetry={reload} />;
	}

	return (
		<div className="space-y-3">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div>
					<span className="text-sm font-semibold text-on-surface">
						{t("admin.parents.credits.balance", { amount: money(balance.availableBalance) })}
					</span>
				</div>
				<Button size="sm" variant="outline" onClick={() => setAdding(true)}>
					{t("admin.parents.credits.addCredit")}
				</Button>
			</div>

			{balance.credits.length > 0 && (
				<div className="space-y-1">
					{balance.credits.map((c) => (
						<div
							key={c.id}
							className="flex items-center justify-between text-xs rounded border border-border p-2"
						>
							<div>
								<span className="text-on-surface-variant">{c.reason}</span>
								<span className="ml-2 text-text-light">({formatDate(c.createdAt, "—")})</span>
							</div>
							<div className="flex gap-3">
								<span className="text-on-surface font-medium">{money(c.amount)}</span>
								<span className="text-text-light">
									{t("admin.parents.credits.remaining", { amount: money(c.remaining) })}
								</span>
							</div>
						</div>
					))}
				</div>
			)}

			{adding && (
				<AddCreditDialog
					onAdd={async (amount, reason) => {
						await addParentCredit(parentId, amount, reason);
						setAdding(false);
						reload();
					}}
					onClose={() => setAdding(false)}
				/>
			)}
		</div>
	);
}

function AddCreditDialog({
	onAdd,
	onClose,
}: Readonly<{
	onAdd: (amount: number, reason: string) => Promise<void>;
	onClose: () => void;
}>) {
	const [amount, setAmount] = useState("");
	const [reason, setReason] = useState("");

	return (
		<FormDialog
			title={t("admin.parents.credits.addCreditTitle")}
			maxWidth="max-w-md"
			submitLabel={t("admin.parents.credits.addBtn")}
			submitDisabled={!(Number(amount) > 0) || !reason.trim()}
			onSubmit={() => onAdd(Number(amount), reason)}
			onClose={onClose}
		>
			<Field
				label={t("admin.parents.credits.amountLabel")}
				type="number"
				step="0.01"
				min="0.01"
				value={amount}
				onChange={setAmount}
				required
			/>
			<Field
				label={t("admin.parents.credits.reasonLabel")}
				value={reason}
				onChange={setReason}
				required
			/>
		</FormDialog>
	);
}
