import { useState } from "react";
import {
	changeShopOrderLineSize,
	type ShopOrder,
	type ShopOrderDetail,
	type ShopOrderLine,
	setShopOrderLinesDelivered,
} from "@/api/shopOrders";
import { SelectField } from "@/components/form";
import { Alert, Button, DetailSection, EditDialog } from "@/components/ui";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { money } from "@/utils/money";
import { LineDeliveryToggle } from "../LineDeliveryToggle";

interface ShopItemsSectionProps {
	order: ShopOrder;
	/** Paid and not cancelled: lines can be handed over and change size. */
	editable: boolean;
	onUpdate: (detail: ShopOrderDetail) => void;
}

/** What was bought, ticked off as it is handed over. Prices are the ones paid and never change. */
export function ShopItemsSection({ order, editable, onUpdate }: Readonly<ShopItemsSectionProps>) {
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [sizing, setSizing] = useState<number | null>(null);
	const sizingLine = sizing === null ? undefined : order.items[sizing];

	async function setDelivered(index: number, delivered: boolean) {
		setBusy(true);
		setError(null);
		try {
			onUpdate(await setShopOrderLinesDelivered(order.id, [index], delivered));
		} catch (err) {
			setError(errorMessage(err, t("common.requestError")));
		} finally {
			setBusy(false);
		}
	}

	return (
		<DetailSection title={t("admin.equipment.shopOrders.sectionItems")} count={order.items.length}>
			<div className="overflow-x-auto">
				<table className="w-full text-sm">
					<thead>
						<tr className="border-b border-border text-start text-xs uppercase text-text-light">
							<th className="pb-2 pr-4 text-start">{t("admin.equipment.colItem")}</th>
							<th className="pb-2 pr-4 text-start">{t("admin.equipment.colSize")}</th>
							<th className="pb-2 pr-4 text-center">{t("admin.equipment.colQty")}</th>
							<th className="pb-2 text-right">{t("admin.equipment.colPrice")}</th>
							{editable && (
								<th className="pb-2 pl-4 text-start">{t("admin.equipment.delivery.column")}</th>
							)}
						</tr>
					</thead>
					<tbody>
						{order.items.map((line, index) => (
							<tr key={`${line.itemId}-${line.size}`} className="border-b border-border/50">
								<td className="py-2 pr-4 font-medium">{line.name}</td>
								<td className="py-2 pr-4 text-text-light">
									<span className="flex flex-wrap items-center gap-x-2">
										{line.size ?? "—"}
										{editable && !line.delivered && line.availableSizes.length > 1 && (
											<Button
												variant="link"
												size="sm"
												onClick={() => setSizing(index)}
												aria-label={t("admin.equipment.shopOrders.changeSizeOf", {
													name: line.name,
												})}
											>
												{t("admin.equipment.shopOrders.changeSize")}
											</Button>
										)}
									</span>
								</td>
								<td className="py-2 pr-4 text-center">{line.quantity}</td>
								<td className="whitespace-nowrap py-2 text-right">
									{money(line.price * line.quantity)}
								</td>
								{editable && (
									<td className="py-2 pl-4">
										<LineDeliveryToggle
											name={line.name}
											delivered={line.delivered}
											deliveredOn={line.deliveredOn}
											disabled={busy}
											onChange={(on) => void setDelivered(index, on)}
										/>
									</td>
								)}
							</tr>
						))}
					</tbody>
					<tfoot>
						<tr>
							<td colSpan={3} className="pt-3 font-semibold">
								{t("common.total")}
							</td>
							<td className="whitespace-nowrap pt-3 text-right font-semibold">
								{money(order.totalAmount)}
							</td>
							{editable && <td />}
						</tr>
					</tfoot>
				</table>
			</div>
			{error && <Alert className="mt-3">{error}</Alert>}
			{sizing !== null && sizingLine && (
				<LineSizeDialog
					line={sizingLine}
					save={(size) => changeShopOrderLineSize(order.id, sizing, size)}
					onSaved={onUpdate}
					onClose={() => setSizing(null)}
				/>
			)}
		</DetailSection>
	);
}

function LineSizeDialog({
	line,
	save,
	onSaved,
	onClose,
}: Readonly<{
	line: ShopOrderLine;
	save: (size: string) => Promise<ShopOrderDetail>;
	onSaved: (detail: ShopOrderDetail) => void;
	onClose: () => void;
}>) {
	const [size, setSize] = useState(line.size ?? "");
	const [error, setError] = useState<string | null>(null);

	async function submit(): Promise<boolean> {
		setError(null);
		try {
			onSaved(await save(size));
			return true;
		} catch (err) {
			setError(errorMessage(err, t("common.requestError")));
			return false;
		}
	}

	return (
		<EditDialog
			open
			title={t("admin.equipment.shopOrders.changeSizeOf", { name: line.name })}
			dirty={size !== (line.size ?? "")}
			error={error}
			saveDisabled={!size || size === line.size}
			onSave={submit}
			onClose={onClose}
		>
			<SelectField
				label={t("admin.equipment.colSize")}
				value={size}
				options={line.availableSizes.map((s) => ({ value: s, label: s }))}
				onChange={setSize}
			/>
		</EditDialog>
	);
}
