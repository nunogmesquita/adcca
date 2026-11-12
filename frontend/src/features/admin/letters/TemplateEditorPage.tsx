import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { apiErrorMessage } from "@/api/http";
import {
	deleteLetterTemplate,
	fetchLetterTemplate,
	type LetterTemplate,
	type LetterTemplateRequest,
	updateLetterTemplate,
} from "@/api/letters";
import { fetchSettings } from "@/api/settings";
import { Field, FormSection, TextAreaField } from "@/components/form";
import { Button, ConfirmDialog, LoadError, LoadingState, showSuccess } from "@/components/ui";
import { AdminDetailPage } from "@/features/admin/shared/AdminDetailPage";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { LetterContentForm } from "./LetterContentForm";
import { PdfPreview } from "./PdfPreview";
import { TemplateFieldsEditor } from "./TemplateFieldsEditor";

const BACK = "/admin/oficios?tab=modelos";
const CARD = "rounded-xl border border-border bg-surface p-5 [&>div]:mb-0";

/** A template: its name, the text a document copies, and how each blank is asked for. */
export function TemplateEditorPage() {
	const { id = "" } = useParams();
	const loaded = useAsync(() => fetchLetterTemplate(id), [id]);
	const settings = useAsync(fetchSettings, []);

	if (loaded.status === "loading") return <LoadingState />;
	if (loaded.status === "error") {
		return (
			<LoadError message={t("admin.letters.templateEditor.errorLoad")} onRetry={loaded.reload} />
		);
	}
	const signer = settings.data
		? [settings.data.letterSignerName, settings.data.letterSignerRole]
		: [];
	return (
		<TemplateEditor
			key={loaded.data.id}
			initial={loaded.data}
			defaultSigner={signer.filter(Boolean).join(", ")}
		/>
	);
}

function TemplateEditor({
	initial,
	defaultSigner,
}: Readonly<{ initial: LetterTemplate; defaultSigner: string }>) {
	const navigate = useNavigate();
	const [saved, setSaved] = useState(initial);
	const [form, setForm] = useState<LetterTemplateRequest>(() => toRequest(initial));
	const [busy, setBusy] = useState<"save" | "delete" | null>(null);
	const [confirmDelete, setConfirmDelete] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const dirty = JSON.stringify(form) !== JSON.stringify(toRequest(saved));
	const today = new Date().toISOString().slice(0, 10);

	async function save() {
		setBusy("save");
		setError(null);
		try {
			const result = await updateLetterTemplate(saved.id, form);
			setSaved(result);
			setForm(toRequest(result));
			showSuccess(t("admin.letters.templateEditor.saved"));
		} catch (err) {
			setError(apiErrorMessage(err, t("admin.letters.templateEditor.errorSave")));
		} finally {
			setBusy(null);
		}
	}

	async function remove() {
		setBusy("delete");
		try {
			await deleteLetterTemplate(saved.id);
			navigate(BACK);
		} catch (err) {
			setError(apiErrorMessage(err, t("admin.letters.templateEditor.errorSave")));
			setBusy(null);
			setConfirmDelete(false);
		}
	}

	return (
		<AdminDetailPage
			wide
			backLabel={t("admin.letters.templateEditor.back")}
			onBack={() => navigate(BACK)}
			title={t("admin.letters.templateEditor.titlePrefix", { name: form.name || saved.name })}
			subtitle={t("admin.letters.templateEditor.note")}
			onDelete={() => setConfirmDelete(true)}
			extraActions={
				<Button onClick={save} loading={busy === "save"} disabled={!dirty || !form.name.trim()}>
					{t("admin.letters.templateEditor.save")}
				</Button>
			}
			menuActions={[
				{
					key: "save",
					label: t("admin.letters.templateEditor.save"),
					icon: "save",
					onSelect: save,
					disabled: !dirty || !form.name.trim(),
				},
			]}
			error={error}
		>
			<div className="flex flex-wrap items-start gap-6">
				<div className="min-w-0 flex-[1_1_28rem]">
					<LetterContentForm
						content={form.content}
						onChange={(content) => setForm((f) => ({ ...f, content }))}
						defaultSigner={defaultSigner}
						before={
							<section className={CARD}>
								<FormSection title={t("admin.letters.templateEditor.detailsSection")}>
									<div className="space-y-4">
										<Field
											label={t("admin.letters.templateEditor.name")}
											value={form.name}
											onChange={(name) => setForm((f) => ({ ...f, name }))}
											required
											maxLength={200}
										/>
										<TextAreaField
											label={t("admin.letters.templateEditor.description")}
											value={form.description ?? ""}
											onChange={(description) =>
												setForm((f) => ({ ...f, description: description || null }))
											}
											rows={2}
											maxLength={500}
										/>
									</div>
								</FormSection>
							</section>
						}
					/>
				</div>
				<div className="min-w-0 flex-[1_1_26rem] space-y-4 lg:sticky lg:top-4">
					<section className={CARD}>
						<FormSection title={t("admin.letters.templateEditor.fieldsSection")}>
							<p className="mb-3 text-sm text-text-light">
								{t("admin.letters.templateEditor.fieldsIntro")}
							</p>
							<TemplateFieldsEditor
								fields={form.content.fields}
								onChange={(fields) => setForm((f) => ({ ...f, content: { ...f.content, fields } }))}
							/>
							{form.content.fields.some((field) => field.type === "DATE") && (
								<p className="mt-3 text-xs text-text-light">
									{t("admin.letters.templateEditor.dateNote")}
								</p>
							)}
						</FormSection>
					</section>
					<PdfPreview draft={{ date: today, content: form.content, fieldValues: {} }} />
				</div>
			</div>

			<ConfirmDialog
				open={confirmDelete}
				title={t("admin.letters.templateEditor.deleteTitle")}
				message={t("admin.letters.templateEditor.deleteMessage")}
				loading={busy === "delete"}
				onConfirm={remove}
				onCancel={() => setConfirmDelete(false)}
			/>
		</AdminDetailPage>
	);
}

function toRequest(template: LetterTemplate): LetterTemplateRequest {
	return { name: template.name, description: template.description, content: template.content };
}
