import { type FormEvent, useState } from "react";
import {
	RESOURCE_CATEGORIES,
	RESOURCE_KINDS,
	type ResourceCategory,
	type ResourceInput,
	type ResourceKind,
} from "@/api/coachResources";
import { Field } from "@/components/form/Field";
import { SelectField } from "@/components/form/SelectField";
import { StagedFileField } from "@/components/form/StagedFileField";
import { Alert, Button, ChipGroup, Dialog, DialogFooter } from "@/components/ui";
import { t } from "@/i18n";
import { sharedPdfProblem } from "@/utils/documentFile";

const isHttps = (url: string) => /^https:\/\/\S+$/i.test(url.trim());

interface ResourceDialogProps {
	readonly onClose: () => void;
	/** Rejects with what went wrong, which stays on screen. */
	readonly onSave: (input: ResourceInput, file: File | null) => Promise<void>;
}

/** Adds a link, a video link or a PDF to Documentação. */
export function ResourceDialog({ onClose, onSave }: ResourceDialogProps) {
	const [title, setTitle] = useState("");
	const [category, setCategory] = useState<ResourceCategory | "">("");
	const [kind, setKind] = useState<ResourceKind>("LINK");
	const [url, setUrl] = useState("");
	const [file, setFile] = useState<File>();
	const [source, setSource] = useState("");
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const isFile = kind === "PDF";

	const submit = async (event: FormEvent) => {
		event.preventDefault();
		if (!category) return;
		if (isFile && !file) return setError(t("coach.resources.dialog.fileMissing"));
		if (!isFile && !isHttps(url)) return setError(t("coach.resources.dialog.urlInvalid"));
		setError(null);
		setSaving(true);
		try {
			await onSave(
				{
					title: title.trim(),
					category,
					kind,
					source: source.trim() || null,
					url: isFile ? null : url.trim(),
				},
				isFile ? (file ?? null) : null,
			);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.resources.dialog.errorSave"));
			setSaving(false);
		}
	};

	return (
		<Dialog open onClose={onClose} title={t("coach.resources.dialog.title")}>
			<form onSubmit={submit} className="space-y-4">
				{error && <Alert>{error}</Alert>}
				<Field
					label={t("coach.resources.dialog.name")}
					value={title}
					required
					maxLength={200}
					onChange={setTitle}
				/>
				<SelectField
					label={t("coach.resources.dialog.category")}
					value={category}
					required
					placeholder={t("coach.resources.dialog.categoryPlaceholder")}
					options={RESOURCE_CATEGORIES.map((value) => ({
						value,
						label: t(`coach.resources.category.${value}`),
					}))}
					onChange={(value) => setCategory(value as ResourceCategory)}
				/>
				<ChipGroup
					legend={t("coach.resources.dialog.kind")}
					hint={t("coach.resources.dialog.kindHint")}
					name="resource-kind"
					options={RESOURCE_KINDS.map((value) => ({
						value,
						label: t(`coach.resources.kind.${value}`),
					}))}
					value={kind}
					onChange={setKind}
				/>
				{isFile ? (
					<StagedFileField
						label={t("coach.resources.dialog.file")}
						file={file}
						disabled={saving}
						accept=".pdf,application/pdf"
						problemOf={sharedPdfProblem}
						onPick={setFile}
						onRemove={() => setFile(undefined)}
					/>
				) : (
					<Field
						label={t("coach.resources.dialog.url")}
						value={url}
						type="url"
						required
						maxLength={2000}
						placeholder="https://"
						onChange={setUrl}
					/>
				)}
				<Field
					label={t("coach.resources.dialog.source")}
					value={source}
					maxLength={160}
					onChange={setSource}
				/>
				<DialogFooter>
					<Button variant="outline" disabled={saving} onClick={onClose}>
						{t("coach.resources.dialog.cancel")}
					</Button>
					<Button type="submit" loading={saving} loadingText={t("coach.resources.dialog.saving")}>
						{t("coach.resources.dialog.save")}
					</Button>
				</DialogFooter>
			</form>
		</Dialog>
	);
}
