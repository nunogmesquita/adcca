import { useEffect, useState } from "react";
import { changeGuardian } from "@/api/athleteLifecycle";
import { fetchParentById, type ParentSearchResult } from "@/api/parents";
import { Field, ParentTypeahead, SelectField } from "@/components/form";
import { Alert, Button, ChipGroup, Dialog, DialogFooter } from "@/components/ui";
import { RELATIONS } from "@/data/constants";
import { t } from "@/i18n";
import { validationMessages as msg, validateEmail, validatePhone } from "@/utils/validation";

interface ChangeGuardianDialogProps {
	athleteId: string;
	currentParentId: string;
	currentParentName: string;
	onClose: () => void;
	onChanged: () => void;
}

type Mode = "existing" | "create";

/** Moves the athlete to another guardian, picked from the parents or created here. */
export function ChangeGuardianDialog({
	athleteId,
	currentParentId,
	currentParentName,
	onClose,
	onChanged,
}: Readonly<ChangeGuardianDialogProps>) {
	const [mode, setMode] = useState<Mode>("existing");
	const [picked, setPicked] = useState<ParentSearchResult | null>(null);
	const [name, setName] = useState("");
	const [email, setEmail] = useState("");
	const [phone, setPhone] = useState("");
	const [relation, setRelation] = useState("");
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	// Whether the current parent keeps another active athlete (else it is archived after the change).
	const [currentKeepsAthletes, setCurrentKeepsAthletes] = useState(true);

	useEffect(() => {
		fetchParentById(currentParentId, true)
			.then((p) => setCurrentKeepsAthletes(p.athletes.some((a) => a.id !== athleteId)))
			.catch(() => {});
	}, [currentParentId, athleteId]);

	const newParentValid =
		name.trim() !== "" &&
		validateEmail(email) &&
		relation !== "" &&
		(!phone || validatePhone(phone));
	const ready =
		mode === "existing" ? picked !== null && picked.id !== currentParentId : newParentValid;

	async function handleConfirm() {
		setSaving(true);
		setError(null);
		try {
			await changeGuardian(
				athleteId,
				mode === "existing" && picked
					? { parentId: picked.id }
					: {
							newParent: {
								name: name.trim(),
								email: email.trim(),
								phone: phone || undefined,
								relation,
								whatsAppConsent: false,
							},
						},
			);
			onChanged();
		} catch (e) {
			setError(e instanceof Error ? e.message : t("admin.athletes.guardian.error"));
			setSaving(false);
		}
	}

	return (
		<Dialog open onClose={onClose} title={t("admin.athletes.guardian.title")} maxWidth="max-w-lg">
			<div className="space-y-4 text-sm text-text-light">
				<p>{t("admin.athletes.guardian.current", { name: currentParentName })}</p>
				<ChipGroup
					legend={t("admin.athletes.guardian.title")}
					hideLegend
					name="guardian-mode"
					options={[
						{ value: "existing", label: t("admin.athletes.guardian.existing") },
						{ value: "create", label: t("admin.athletes.guardian.create") },
					]}
					value={mode}
					onChange={setMode}
				/>
				{mode === "existing" ? (
					<ParentTypeahead value={picked} onSelect={setPicked} onClear={() => setPicked(null)} />
				) : (
					<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
						<Field
							label={t("admin.parents.form.nameLabel")}
							value={name}
							onChange={setName}
							required
						/>
						<Field
							label={t("admin.parents.form.emailLabel")}
							value={email}
							type="email"
							onChange={setEmail}
							validate={validateEmail}
							errorMessage={msg.invalidEmail}
							required
						/>
						<Field
							label={t("admin.parents.form.phoneLabel")}
							value={phone}
							onChange={setPhone}
							maxLength={9}
							digitsOnly
							validate={validatePhone}
							errorMessage={msg.invalidPhone}
						/>
						<SelectField
							label={t("admin.parents.form.relationLabel")}
							value={relation}
							options={RELATIONS.map((r) => ({ value: r.key, label: r.label }))}
							onChange={setRelation}
							placeholder={t("admin.parents.form.relationPlaceholder")}
							required
						/>
					</div>
				)}
				<p>{t("admin.athletes.guardian.explain", { from: currentParentName })}</p>
				{!currentKeepsAthletes && (
					<Alert tone="info">
						{t("admin.athletes.guardian.leftWithout", { from: currentParentName })}
					</Alert>
				)}
				{error && <Alert>{error}</Alert>}
			</div>
			<DialogFooter>
				<Button variant="outline" onClick={onClose} disabled={saving}>
					{t("common.cancel")}
				</Button>
				<Button
					onClick={handleConfirm}
					loading={saving}
					loadingText={t("common.saving")}
					disabled={!ready}
				>
					{t("admin.athletes.guardian.confirm")}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
