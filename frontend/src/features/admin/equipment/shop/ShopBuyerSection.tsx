import { useState } from "react";
import { type ShopOrder, type ShopOrderDetail, updateShopOrderContact } from "@/api/shopOrders";
import { Field } from "@/components/form";
import {
	DetailField,
	DetailSection,
	EditDialog,
	EmptyState,
	useSectionEdit,
} from "@/components/ui";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { normalizePhone, validateEmail, validatePhone } from "@/utils/validation";

interface ShopBuyerSectionProps {
	order: ShopOrder;
	onUpdate: (detail: ShopOrderDetail) => void;
}

/** Who bought it, with their contacts to correct when mistyped. */
export function ShopBuyerSection({ order, onUpdate }: Readonly<ShopBuyerSectionProps>) {
	const edit = useSectionEdit({
		name: order.buyerName ?? "",
		email: order.buyerEmail ?? "",
		phone: order.buyerPhone ?? "",
	});
	const [error, setError] = useState<string | null>(null);
	const title = t("admin.equipment.shopOrders.sectionBuyer");
	const { draft } = edit;
	const valid =
		draft !== null &&
		draft.name.trim() !== "" &&
		validateEmail(draft.email.trim()) &&
		validatePhone(draft.phone);

	async function save(): Promise<boolean> {
		if (!draft || !valid) return false;
		setError(null);
		try {
			onUpdate(
				await updateShopOrderContact(order.id, {
					name: draft.name.trim(),
					email: draft.email.trim(),
					phone: draft.phone,
				}),
			);
			return true;
		} catch (err) {
			setError(errorMessage(err, t("common.requestError")));
			return false;
		}
	}

	return (
		<>
			<DetailSection title={title} onEdit={order.erased ? undefined : edit.open}>
				{order.erased ? (
					<EmptyState variant="section" message={t("admin.equipment.shopOrders.erasedNote")} />
				) : (
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
						<DetailField label={t("admin.equipment.shopOrders.name")} value={order.buyerName} />
						<DetailField
							label={t("admin.equipment.shopOrders.email")}
							value={
								<a
									href={`mailto:${order.buyerEmail}`}
									className="break-all text-primary hover:underline"
								>
									{order.buyerEmail}
								</a>
							}
						/>
						<DetailField
							label={t("admin.equipment.shopOrders.phone")}
							value={
								<a href={`tel:+351${order.buyerPhone}`} className="text-primary hover:underline">
									{order.buyerPhone}
								</a>
							}
						/>
					</div>
				)}
			</DetailSection>
			<EditDialog
				open={edit.isOpen}
				title={t("common.editSection", { section: title.toLowerCase() })}
				description={t("admin.equipment.shopOrders.contactHint")}
				dirty={edit.dirty}
				error={error}
				saveDisabled={!valid}
				onSave={save}
				onClose={() => {
					edit.close();
					setError(null);
				}}
			>
				{draft && (
					<div className="grid gap-4">
						<Field
							label={t("admin.equipment.shopOrders.name")}
							value={draft.name}
							required
							maxLength={255}
							onChange={(name) => edit.setDraft({ ...draft, name })}
						/>
						<Field
							label={t("admin.equipment.shopOrders.email")}
							type="email"
							value={draft.email}
							required
							maxLength={255}
							validate={(v) => validateEmail(v.trim())}
							errorMessage={t("admin.equipment.shopOrders.emailInvalid")}
							onChange={(email) => edit.setDraft({ ...draft, email })}
						/>
						<Field
							label={t("admin.equipment.shopOrders.phone")}
							type="tel"
							value={draft.phone}
							required
							inputFilter={normalizePhone}
							validate={validatePhone}
							errorMessage={t("admin.equipment.shopOrders.phoneInvalid")}
							onChange={(phone) => edit.setDraft({ ...draft, phone })}
						/>
					</div>
				)}
			</EditDialog>
		</>
	);
}
