import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";

interface LineDeliveryToggleProps {
	/** The article, for the checkbox's accessible name. */
	name: string;
	delivered: boolean;
	/** The day it was handed over (yyyy-MM-dd), when recorded. */
	deliveredOn: string | null;
	disabled?: boolean;
	onChange: (delivered: boolean) => void;
}

/** An order line's "handed over" tick, with the day it was ticked next to it. */
export function LineDeliveryToggle({
	name,
	delivered,
	deliveredOn,
	disabled = false,
	onChange,
}: Readonly<LineDeliveryToggleProps>) {
	return (
		<label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap">
			<input
				type="checkbox"
				checked={delivered}
				disabled={disabled}
				onChange={(e) => onChange(e.target.checked)}
				aria-label={t("admin.equipment.delivery.toggle", { name })}
				className="checkbox-primary"
			/>
			{delivered && deliveredOn && (
				<span className="text-xs text-text-light">
					{t("admin.equipment.delivery.on", { date: formatDate(deliveredOn) })}
				</span>
			)}
		</label>
	);
}
