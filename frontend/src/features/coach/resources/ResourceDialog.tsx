import { useState } from "react";
import {
	type CoachResource,
	RESOURCE_CATEGORIES,
	RESOURCE_KINDS,
	type ResourceCategory,
	type ResourceInput,
	type ResourceKind,
} from "@/api/coachResources";
import { Field } from "@/components/form/Field";
import { FileField } from "@/components/form/FileField";
import { SelectField } from "@/components/form/SelectField";
import { ChipGroup, FormDialog } from "@/components/ui";
import { t } from "@/i18n";

const isHttps = (url: string) => /^https:\/\/\S+$/i.test(url.trim());

interface ResourceDialogProps {
	/** The entry being edited; without it the dialog adds a new one. */
	readonly resource?: CoachResource;
	readonly onClose: () => void;
	/** Rejects with what went wrong, which stays on screen. */
	readonly onSave: (input: ResourceInput, file: File | null) => Promise<void>;
}

/**
 * Adds a link, a video link or a PDF to Documentação, or edits one. When editing a PDF the file it
 * has is kept unless another is picked.
 */
export function ResourceDialog({ resource, onClose, onSave }: ResourceDialogProps) {
	const hasFile = resource?.kind === "PDF";
	const [title, setTitle] = useState(resource?.title ?? "");
	const [category, setCategory] = useState<ResourceCategory | "">(resource?.category ?? "");
	const [kind, setKind] = useState<ResourceKind>(resource?.kind ?? "LINK");
	// A PDF's url is a signed link that expires, so it is not something to edit.
	const [url, setUrl] = useState(hasFile ? "" : (resource?.url ?? ""));
	const [file, setFile] = useState<File>();
	const [source, setSource] = useState(resource?.source ?? "");

	const isFile = kind === "PDF";

	function problem() {
		if (isFile && !file && !hasFile) return t("coach.resources.dialog.fileMissing");
		if (!isFile && !isHttps(url)) return t("coach.resources.dialog.urlInvalid");
		return null;
	}

	return (
		<FormDialog
			title={t(resource ? "coach.resources.dialog.editTitle" : "coach.resources.dialog.title")}
			submitLabel={t(resource ? "coach.resources.dialog.saveEdit" : "coach.resources.dialog.save")}
			submittingLabel={t("coach.resources.dialog.saving")}
			submitDisabled={!category}
			check={problem}
			onSubmit={() =>
				category &&
				onSave(
					{
						title: title.trim(),
						category,
						kind,
						source: source.trim() || null,
						url: isFile ? null : url.trim(),
					},
					isFile ? (file ?? null) : null,
				)
			}
			onClose={onClose}
		>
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
				<FileField
					kind="pdf"
					label={t(hasFile ? "coach.resources.dialog.fileReplace" : "coach.resources.dialog.file")}
					file={file}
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
		</FormDialog>
	);
}
