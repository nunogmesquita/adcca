import type React from "react";
import { useState } from "react";
import {
	type CreateParentRequest,
	createParent,
	type ParentDetail,
	updateParent,
} from "@/api/admin.ts";
import { Button } from "@/components/ui";
import { RELATIONS } from "@/data/constants.ts";
import { t } from "@/i18n";

interface CreateParentFormProps {
	initial?: ParentDetail;
	onSave: (saved: ParentDetail) => void;
	onCancel: () => void;
}

export function CreateParentForm({ initial, onSave, onCancel }: Readonly<CreateParentFormProps>) {
	const isEdit = !!initial;
	const [name, setName] = useState(initial?.name ?? "");
	const [email, setEmail] = useState(initial?.email ?? "");
	const [phone, setPhone] = useState(initial?.phone ?? "");
	const [nif, setNif] = useState(initial?.nif ?? "");
	const [cc, setCc] = useState(initial?.cc ?? "");
	const [ccValidity, setCcValidity] = useState(initial?.ccValidity ?? "");
	const [relation, setRelation] = useState(initial?.relation ?? "");
	const [whatsAppConsent, setWhatsAppConsent] = useState(initial?.whatsAppConsent ?? false);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		setLoading(true);
		setError(null);

		const request: CreateParentRequest = {
			name,
			email,
			phone: phone || undefined,
			nif: nif || undefined,
			cc: cc || undefined,
			ccValidity: ccValidity || undefined,
			relation,
			whatsAppConsent,
		};

		try {
			const saved = isEdit ? await updateParent(initial.id, request) : await createParent(request);
			onSave(saved);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("admin.parents.form.errorSave"));
		} finally {
			setLoading(false);
		}
	}

	return (
		<div className="max-w-2xl">
			<button
				type="button"
				onClick={onCancel}
				className="text-sm text-primary hover:underline cursor-pointer mb-6"
			>
				← {isEdit ? t("admin.parents.form.backCancel") : t("admin.parents.form.backToList")}
			</button>

			<h1 className="font-heading text-2xl font-semibold text-gray-800 mb-6">
				{isEdit ? t("admin.parents.form.titleEdit") : t("admin.parents.form.titleCreate")}
			</h1>

			{error && (
				<div className="mb-4 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-700">
					{error}
				</div>
			)}

			<form onSubmit={handleSubmit} className="space-y-4">
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<div>
						<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="parent-name">
							{t("admin.parents.form.nameLabel")}
						</label>
						<input
							id="parent-name"
							type="text"
							value={name}
							onChange={(e) => setName(e.target.value)}
							className="form-input"
							required
						/>
					</div>
					<div>
						<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="parent-email">
							{t("admin.parents.form.emailLabel")}
						</label>
						<input
							id="parent-email"
							type="email"
							value={email}
							onChange={(e) => setEmail(e.target.value)}
							className="form-input"
							required
						/>
					</div>
				</div>

				<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
					<div>
						<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="parent-phone">
							{t("admin.parents.form.phoneLabel")}
						</label>
						<input
							id="parent-phone"
							type="text"
							value={phone}
							onChange={(e) => setPhone(e.target.value)}
							placeholder={t("admin.parents.form.phonePlaceholder")}
							maxLength={9}
							className="form-input"
						/>
					</div>
					<div>
						<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="parent-nif">
							{t("admin.parents.form.nifLabel")}
						</label>
						<input
							id="parent-nif"
							type="text"
							value={nif}
							onChange={(e) => setNif(e.target.value)}
							maxLength={9}
							className="form-input"
						/>
					</div>
					<div>
						<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="parent-cc">
							{t("admin.parents.form.ccLabel")}
						</label>
						<input
							id="parent-cc"
							type="text"
							value={cc}
							onChange={(e) => setCc(e.target.value)}
							maxLength={13}
							className="form-input"
						/>
					</div>
				</div>

				<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
					<div>
						<label
							className="mb-1 block text-sm font-medium text-gray-800"
							htmlFor="parent-cc-validity"
						>
							{t("admin.parents.form.ccValidityLabel")}
						</label>
						<input
							id="parent-cc-validity"
							type="date"
							value={ccValidity}
							onChange={(e) => setCcValidity(e.target.value)}
							className="form-input"
						/>
					</div>
				</div>

				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<div>
						<label
							className="mb-1 block text-sm font-medium text-gray-800"
							htmlFor="parent-relation"
						>
							{t("admin.parents.form.relationLabel")}
						</label>
						<select
							id="parent-relation"
							value={relation}
							onChange={(e) => setRelation(e.target.value)}
							className="form-input"
							required
						>
							<option value="">{t("admin.parents.form.relationPlaceholder")}</option>
							{RELATIONS.map((r) => (
								<option key={r.key} value={r.key}>
									{r.label}
								</option>
							))}
						</select>
					</div>
					<div className="flex items-end">
						<label className="flex items-center gap-2 text-sm text-gray-800 cursor-pointer">
							<input
								type="checkbox"
								checked={whatsAppConsent}
								onChange={(e) => setWhatsAppConsent(e.target.checked)}
								className="h-4 w-4 rounded border-border text-primary"
							/>
							<span>{t("admin.parents.form.whatsAppConsent")}</span>
						</label>
					</div>
				</div>

				<div className="flex gap-3 pt-4">
					<Button type="submit" loading={loading} loadingText={t("common.saving")}>
						{isEdit ? t("admin.parents.form.saveEdit") : t("admin.parents.form.saveCreate")}
					</Button>
					<Button variant="outline" onClick={onCancel} disabled={loading}>
						{t("common.cancel")}
					</Button>
				</div>
			</form>
		</div>
	);
}
