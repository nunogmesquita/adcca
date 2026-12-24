import { StatusBadge } from "@/components/ui";
import { statusLabel } from "@/components/ui/status";
import { t } from "@/i18n";

const STATUSES = ["PENDING", "AWAITING", "PARTIALLY_DELIVERED", "COMPLETED", "CANCELLED"] as const;

interface OrderStatusSelectProps {
	status: string;
	/** Something was already handed over: the order can only be completed until it is unticked. */
	hasDeliveries: boolean;
	disabled?: boolean;
	onChange: (status: string) => void;
}

/** An equipment order's status, to change by hand; "Entregue em parte" follows the ticked lines. */
export function OrderStatusSelect({
	status,
	hasDeliveries,
	disabled = false,
	onChange,
}: Readonly<OrderStatusSelectProps>) {
	return (
		<div className="flex min-w-0 items-center gap-2">
			<span className="shrink-0 text-sm text-text-light">{t("admin.equipment.orderLabel")}</span>
			<select
				value={status}
				onChange={(e) => onChange(e.target.value)}
				disabled={disabled}
				className="form-input min-w-0 flex-1 sm:w-auto sm:flex-none"
				aria-label={t("admin.equipment.orderLabel")}
			>
				{STATUSES.map((value) => (
					<option
						key={value}
						value={value}
						disabled={value === "PARTIALLY_DELIVERED" || (hasDeliveries && value !== "COMPLETED")}
					>
						{statusLabel("equipmentOrder", value)}
					</option>
				))}
			</select>
			{/* The select already says it on a phone, where there is no room for both. */}
			<span className="hidden shrink-0 sm:inline">
				<StatusBadge kind="equipmentOrder" status={status} />
			</span>
		</div>
	);
}
