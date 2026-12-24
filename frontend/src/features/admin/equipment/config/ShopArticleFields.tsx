import type { ShopArticleSettings } from "@/api/equipment";
import { TextAreaField } from "@/components/form";
import { MultiSelectChips, ToggleSwitch } from "@/components/ui";
import { t } from "@/i18n";

interface ShopArticleFieldsProps {
	value: ShopArticleSettings;
	/** The sizes the article is sold in; without any, the whole article sells out at once. */
	sizes: string[];
	onChange: (value: ShopArticleSettings) => void;
	disabled?: boolean;
}

/** An article's part in the public Loja: whether it is there, its description and what is sold out. */
export function ShopArticleFields({
	value,
	sizes,
	onChange,
	disabled = false,
}: Readonly<ShopArticleFieldsProps>) {
	const text = (key: "inShop" | "soldOut") => t(`admin.equipment.config.shop.${key}`);
	const row = (key: "inShop" | "soldOut") => (
		<div className="flex min-h-11 items-center justify-between gap-4">
			<span className="text-sm text-on-surface">{text(key)}</span>
			<ToggleSwitch
				checked={value[key]}
				onChange={(on) => onChange({ ...value, [key]: on })}
				disabled={disabled}
				aria-label={text(key)}
			/>
		</div>
	);

	return (
		<section className="space-y-3 border-t border-border pt-3">
			<div>
				{row("inShop")}
				<p className="text-xs text-text-light">{t("admin.equipment.config.shop.hint")}</p>
			</div>
			{value.inShop && (
				<>
					<TextAreaField
						label={t("admin.equipment.config.shop.description")}
						value={value.description ?? ""}
						maxLength={500}
						disabled={disabled}
						onChange={(description) => onChange({ ...value, description })}
					/>
					{row("soldOut")}
					{sizes.length > 0 && !value.soldOut && (
						<MultiSelectChips
							label={t("admin.equipment.config.shop.soldOutSizes")}
							options={sizes}
							selected={value.soldOutSizes}
							onChange={(soldOutSizes) => onChange({ ...value, soldOutSizes })}
							disabled={disabled}
						/>
					)}
				</>
			)}
		</section>
	);
}
