import type React from "react";
import { useState } from "react";
import type { AssociationSettings } from "@/api/settings";
import { Button, Dialog, DialogFooter } from "@/components/ui";
import { t } from "@/i18n";
import { Feedback } from "./Feedback";

const PAIRS: { key: keyof AssociationSettings; label: string }[] = [
	{ key: "siblingMultiActivityCumulative", label: t("admin.settings.discounts.pairSiblingMulti") },
	{ key: "siblingCoachChildCumulative", label: t("admin.settings.discounts.pairSiblingCoach") },
	{ key: "multiActivityCoachChildCumulative", label: t("admin.settings.discounts.pairMultiCoach") },
];

interface DiscountsSectionProps {
	form: AssociationSettings;
	onChange: (form: AssociationSettings) => void;
	onSave: (e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) => void;
	loading: boolean;
	message: { ok: boolean; text: string } | null;
}

export function DiscountsSection({
	form,
	onChange,
	onSave,
	loading,
	message,
}: Readonly<DiscountsSectionProps>) {
	const [showCumulativeDialog, setShowCumulativeDialog] = useState(false);

	function setField<K extends keyof AssociationSettings>(key: K, value: AssociationSettings[K]) {
		onChange({ ...form, [key]: value });
	}

	function anyPairActive() {
		return PAIRS.some((p) => form[p.key]);
	}

	function handleCumulativeToggle() {
		if (anyPairActive()) {
			onChange({
				...form,
				siblingMultiActivityCumulative: false,
				siblingCoachChildCumulative: false,
				multiActivityCoachChildCumulative: false,
			});
		} else {
			setShowCumulativeDialog(true);
		}
	}

	return (
		<section className="flex h-full flex-col rounded-xl border border-border bg-surface p-6 shadow-sm">
			<h2 className="mb-4 text-sm font-semibold text-on-surface-variant">
				{t("admin.settings.discounts.title")}
			</h2>
			<form onSubmit={onSave} className="flex flex-1 flex-col">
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

					<div className="flex items-center justify-between">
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

						{anyPairActive() && (
							<button
								type="button"
								onClick={() => setShowCumulativeDialog(true)}
								className="cursor-pointer text-xs text-primary hover:underline"
							>
								{t("admin.settings.discounts.cumulativeConfig")}
							</button>
						)}
					</div>

					<div>
						<label className="mb-1 block text-sm font-medium text-on-surface" htmlFor="payment-day">
							{t("admin.settings.discounts.paymentDayLabel")}
						</label>
						<input
							id="payment-day"
							type="number"
							min={1}
							max={28}
							value={form.paymentDayOfMonth}
							onChange={(e) => setField("paymentDayOfMonth", Number(e.target.value))}
							className="form-input w-24"
						/>
					</div>

					<div>
						<label
							className="mb-1 block text-sm font-medium text-on-surface"
							htmlFor="payment-reminder-day"
						>
							{t("admin.settings.discounts.paymentReminderDayLabel")}
						</label>
						<input
							id="payment-reminder-day"
							type="number"
							min={1}
							max={28}
							value={form.paymentReminderDayOfMonth}
							onChange={(e) => setField("paymentReminderDayOfMonth", Number(e.target.value))}
							className="form-input w-24"
						/>
					</div>

					{message && <Feedback ok={message.ok} text={message.text} />}
				</div>

				<div className="mt-auto pt-4">
					<Button type="submit" loading={loading} loadingText={t("common.saving")}>
						{t("common.save")}
					</Button>
				</div>
			</form>

			<CumulativeDialog
				open={showCumulativeDialog}
				form={form}
				onConfirm={(updated) => {
					onChange(updated);
					setShowCumulativeDialog(false);
				}}
				onClose={() => setShowCumulativeDialog(false)}
			/>
		</section>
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
			<input
				id={id}
				type="number"
				min={0}
				max={100}
				step={0.01}
				value={value}
				onChange={(e) => onChange(Number(e.target.value))}
				className="form-input w-32"
			/>
		</div>
	);
}

function CumulativeDialog({
	form,
	open,
	onConfirm,
	onClose,
}: Readonly<{
	form: AssociationSettings;
	open: boolean;
	onConfirm: (updated: AssociationSettings) => void;
	onClose: () => void;
}>) {
	const [local, setLocal] = useState({ ...form });
	function toggle(key: keyof AssociationSettings) {
		setLocal((prev) => ({ ...prev, [key]: !prev[key] }));
	}

	return (
		<Dialog
			open={open}
			onClose={onClose}
			title={t("admin.settings.discounts.cumulativeDialogTitle")}
			description={t("admin.settings.discounts.cumulativeDialogDesc")}
			maxWidth="max-w-sm"
		>
			<div className="space-y-3">
				{PAIRS.map((p) => (
					<label key={p.key} className="flex cursor-pointer items-center gap-3">
						<input
							type="checkbox"
							checked={!!local[p.key]}
							onChange={() => toggle(p.key)}
							className="checkbox-primary"
						/>
						<span className="text-sm text-on-surface">{p.label}</span>
					</label>
				))}
			</div>
			<DialogFooter>
				<Button variant="outline" onClick={onClose}>
					{t("common.cancel")}
				</Button>
				<Button onClick={() => onConfirm(local)}>{t("common.confirm")}</Button>
			</DialogFooter>
		</Dialog>
	);
}
