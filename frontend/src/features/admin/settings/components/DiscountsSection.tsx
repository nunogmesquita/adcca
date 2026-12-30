import { useState } from "react";
import type { AssociationSettings } from "@/api/settings";
import { CheckboxField } from "@/components/form/CheckboxField";
import { NumberInput } from "@/components/form/NumberInput";
import { Button, FormDialog, InfoTip } from "@/components/ui";
import { t } from "@/i18n";
import { SettingsCard, type SettingsSectionProps } from "./SettingsCard";

const PAIRS: { key: keyof AssociationSettings; label: string }[] = [
	{ key: "siblingMultiActivityCumulative", label: t("admin.settings.discounts.pairSiblingMulti") },
	{ key: "siblingCoachChildCumulative", label: t("admin.settings.discounts.pairSiblingCoach") },
	{ key: "multiActivityCoachChildCumulative", label: t("admin.settings.discounts.pairMultiCoach") },
	{
		key: "siblingEducatorChildCumulative",
		label: t("admin.settings.discounts.pairSiblingEducator"),
	},
	{
		key: "multiActivityEducatorChildCumulative",
		label: t("admin.settings.discounts.pairMultiEducator"),
	},
	{
		key: "coachChildEducatorChildCumulative",
		label: t("admin.settings.discounts.pairCoachEducator"),
	},
];

export function DiscountsSection({ form, onChange, ...save }: SettingsSectionProps) {
	const [showCumulativeDialog, setShowCumulativeDialog] = useState(false);

	function setField<K extends keyof AssociationSettings>(key: K, value: AssociationSettings[K]) {
		onChange({ ...form, [key]: value });
	}

	function anyPairActive() {
		return PAIRS.some((p) => form[p.key]);
	}

	function handleCumulativeToggle() {
		if (anyPairActive()) {
			onChange({ ...form, ...Object.fromEntries(PAIRS.map((p) => [p.key, false])) });
		} else {
			setShowCumulativeDialog(true);
		}
	}

	return (
		<>
			<SettingsCard title={t("admin.settings.discounts.title")} {...save}>
				<div className="space-y-4">
					<PercentField
						id="sibling-discount"
						label={t("admin.settings.discounts.siblingDiscount")}
						value={form.siblingDiscount}
						onChange={(v) => setField("siblingDiscount", v)}
					/>

					<PercentField
						id="multi-activity-discount"
						label={t("admin.settings.discounts.multiActivityDiscount")}
						value={form.multiActivityDiscount}
						onChange={(v) => setField("multiActivityDiscount", v)}
					/>

					<PercentField
						id="coach-child-discount"
						label={t("admin.settings.discounts.coachChildDiscount")}
						value={form.coachChildDiscount}
						onChange={(v) => setField("coachChildDiscount", v)}
					/>

					<PercentField
						id="educator-child-discount"
						label={t("admin.settings.discounts.educatorChildDiscount")}
						value={form.educatorChildDiscount}
						onChange={(v) => setField("educatorChildDiscount", v)}
					/>

					<div className="flex flex-wrap items-center justify-between gap-2">
						<div className="flex items-center gap-2">
							<label className="flex cursor-pointer items-center gap-3" htmlFor="cumulative-toggle">
								<input
									id="cumulative-toggle"
									type="checkbox"
									checked={anyPairActive()}
									onChange={handleCumulativeToggle}
									className="checkbox-primary"
								/>
								<span className="text-sm text-on-surface">
									{t("admin.settings.discounts.cumulative")}
								</span>
							</label>
							<InfoTip
								title={t("admin.settings.discounts.cumulativeInfoTitle")}
								example={t("admin.settings.discounts.cumulativeInfoExample")}
							>
								{t("admin.settings.discounts.cumulativeInfo")}
							</InfoTip>
						</div>

						{anyPairActive() && (
							<Button onClick={() => setShowCumulativeDialog(true)} variant="link" size="sm">
								{t("admin.settings.discounts.cumulativeConfig")}
							</Button>
						)}
					</div>
				</div>
			</SettingsCard>

			{showCumulativeDialog && (
				<CumulativeDialog
					form={form}
					onConfirm={(updated) => {
						onChange(updated);
						setShowCumulativeDialog(false);
					}}
					onClose={() => setShowCumulativeDialog(false)}
				/>
			)}
		</>
	);
}

function PercentField({
	id,
	label,
	value,
	onChange,
}: Readonly<{ id: string; label: string; value: number; onChange: (v: number) => void }>) {
	return (
		<div>
			<label className="mb-1 block text-sm font-medium text-on-surface" htmlFor={id}>
				{label}
			</label>
			<NumberInput
				id={id}
				min={0}
				max={100}
				value={value}
				onChange={onChange}
				className="form-input w-32"
			/>
		</div>
	);
}

function CumulativeDialog({
	form,
	onConfirm,
	onClose,
}: Readonly<{
	form: AssociationSettings;
	onConfirm: (updated: AssociationSettings) => void;
	onClose: () => void;
}>) {
	const [local, setLocal] = useState(form);

	return (
		<FormDialog
			title={t("admin.settings.discounts.cumulativeDialogTitle")}
			description={t("admin.settings.discounts.cumulativeDialogDesc")}
			maxWidth="max-w-sm"
			submitLabel={t("common.confirm")}
			onSubmit={() => onConfirm(local)}
			onClose={onClose}
		>
			{PAIRS.map(({ key, label }) => (
				<CheckboxField
					key={key}
					label={label}
					checked={Boolean(local[key])}
					onChange={(on) => setLocal({ ...local, [key]: on })}
					flush
				/>
			))}
		</FormDialog>
	);
}
