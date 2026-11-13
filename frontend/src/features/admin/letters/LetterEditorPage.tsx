import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { apiErrorMessage } from "@/api/http";
import {
	deleteLetter,
	duplicateLetter,
	fetchLetter,
	fetchLetterPdf,
	issueLetter,
	type Letter,
	type LetterDraft,
	letterFileName,
	updateLetter,
} from "@/api/letters";
import { fetchSettings } from "@/api/settings";
import { FormSection } from "@/components/form";
import {
	Button,
	ConfirmDialog,
	LoadError,
	LoadingState,
	StatusBadge,
	showSuccess,
} from "@/components/ui";
import { AdminDetailPage } from "@/features/admin/shared/AdminDetailPage";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { downloadBlob } from "@/utils/pdfUtils";
import { LetterContentForm } from "./LetterContentForm";
import { PdfPreview } from "./PdfPreview";
import { TemplateFieldsForm } from "./TemplateFieldsForm";

const LIST = "/admin/oficios";

/** One ofício: its form beside the PDF it prints. Issued ones are read-only. */
export function LetterEditorPage() {
	const { id = "" } = useParams();
	const loaded = useAsync(() => fetchLetter(id), [id]);
	const settings = useAsync(fetchSettings, []);

	if (loaded.status === "loading") return <LoadingState />;
	if (loaded.status === "error") {
		return <LoadError message={t("admin.letters.editor.errorLoad")} onRetry={loaded.reload} />;
	}
	const signer = settings.data
		? [settings.data.letterSignerName, settings.data.letterSignerRole]
		: [];
	return (
		<LetterEditor
			key={loaded.data.id}
			initial={loaded.data}
			defaultSigner={signer.filter(Boolean).join(", ")}
		/>
	);
}

function LetterEditor({
	initial,
	defaultSigner,
}: Readonly<{ initial: Letter; defaultSigner: string }>) {
	const navigate = useNavigate();
	const [letter, setLetter] = useState(initial);
	const [draft, setDraft] = useState<LetterDraft>(() => toDraft(initial));
	const [busy, setBusy] = useState<"save" | "issue" | "duplicate" | "delete" | "download" | null>(
		null,
	);
	const [confirm, setConfirm] = useState<"issue" | "delete" | null>(null);
	const [error, setError] = useState<string | null>(null);
	const issued = letter.status === "ISSUED";
	const dirty = JSON.stringify(draft) !== JSON.stringify(toDraft(letter));

	useEffect(() => setDraft(toDraft(letter)), [letter]);

	async function run<T>(
		kind: NonNullable<typeof busy>,
		action: () => Promise<T>,
	): Promise<T | undefined> {
		setBusy(kind);
		setError(null);
		try {
			return await action();
		} catch (err) {
			setError(apiErrorMessage(err, t("admin.letters.editor.errorSave")));
			return undefined;
		} finally {
			setBusy(null);
		}
	}

	async function save() {
		const saved = await run("save", () => updateLetter(letter.id, draft));
		if (saved) {
			setLetter(saved);
			showSuccess(t("admin.letters.editor.saved"));
		}
	}

	async function issue() {
		setConfirm(null);
		const result = await run("issue", async () => {
			if (dirty) await updateLetter(letter.id, draft);
			return issueLetter(letter.id);
		});
		if (result) setLetter(result);
	}

	async function duplicate() {
		const copy = await run("duplicate", () => duplicateLetter(letter.id));
		if (copy) navigate(`${LIST}/${copy.id}`);
	}

	async function remove() {
		setConfirm(null);
		const done = await run("delete", async () => {
			await deleteLetter(letter.id);
			return true;
		});
		if (done) navigate(LIST);
	}

	async function download() {
		const blob = await run("download", async () => {
			if (dirty && !issued) setLetter(await updateLetter(letter.id, draft));
			return fetchLetterPdf(letter.id);
		});
		if (blob) downloadBlob(blob, letterFileName(subjectOf(draft), draft.date));
	}

	const actions = (
		<>
			<Button variant="secondary" onClick={download} loading={busy === "download"}>
				{t("admin.letters.editor.download")}
			</Button>
			<Button variant="secondary" onClick={duplicate} loading={busy === "duplicate"}>
				{t("admin.letters.editor.duplicate")}
			</Button>
			{!issued && (
				<>
					<Button variant="secondary" onClick={save} loading={busy === "save"} disabled={!dirty}>
						{t("admin.letters.editor.save")}
					</Button>
					<Button onClick={() => setConfirm("issue")} loading={busy === "issue"}>
						{t("admin.letters.editor.issue")}
					</Button>
				</>
			)}
		</>
	);

	return (
		<AdminDetailPage
			wide
			backLabel={t("admin.letters.editor.back")}
			onBack={() => navigate(LIST)}
			title={subjectOf(draft) || t("admin.letters.noSubject")}
			onDelete={() => setConfirm("delete")}
			extraActions={actions}
			menuActions={[
				{
					key: "download",
					label: t("admin.letters.editor.download"),
					icon: "download",
					onSelect: download,
				},
				{
					key: "duplicate",
					label: t("admin.letters.editor.duplicate"),
					icon: "content_copy",
					onSelect: duplicate,
				},
				...(issued
					? []
					: [
							{
								key: "save",
								label: t("admin.letters.editor.save"),
								icon: "save",
								onSelect: save,
								disabled: !dirty,
							},
							{
								key: "issue",
								label: t("admin.letters.editor.issue"),
								icon: "task_alt",
								onSelect: () => setConfirm("issue"),
							},
						]),
			]}
			error={error}
		>
			<div className="-mt-4 mb-6 flex flex-wrap items-center gap-2 text-sm text-text-light">
				<StatusBadge kind="letter" status={letter.status} />
				{letter.templateName && (
					<span>{t("admin.letters.editor.fromTemplate", { name: letter.templateName })}</span>
				)}
				<span>
					{issued ? t("admin.letters.editor.issuedNote") : t("admin.letters.editor.draftNote")}
				</span>
			</div>

			<div className="flex flex-wrap items-start gap-6">
				<div className="min-w-0 flex-[1_1_28rem]">
					<LetterContentForm
						content={draft.content}
						onChange={(content) => setDraft((d) => ({ ...d, content }))}
						date={{ value: draft.date, onChange: (date) => setDraft((d) => ({ ...d, date })) }}
						defaultSigner={defaultSigner}
						disabled={issued}
						before={
							draft.content.fields.length > 0 && (
								<section className="rounded-xl border border-border bg-surface p-5 [&>div]:mb-0">
									<FormSection title={t("admin.letters.editor.fieldsSection")}>
										<TemplateFieldsForm
											fields={draft.content.fields}
											values={draft.fieldValues}
											onChange={(fieldValues) => setDraft((d) => ({ ...d, fieldValues }))}
											disabled={issued}
										/>
									</FormSection>
								</section>
							)
						}
					/>
				</div>
				<div className="min-w-0 flex-[1_1_26rem] lg:sticky lg:top-4">
					<PdfPreview draft={draft} />
				</div>
			</div>

			<ConfirmDialog
				open={confirm === "issue"}
				variant="primary"
				title={t("admin.letters.editor.issueTitle")}
				message={t("admin.letters.editor.issueMessage")}
				confirmLabel={t("admin.letters.editor.issue")}
				onConfirm={issue}
				onCancel={() => setConfirm(null)}
			/>
			<ConfirmDialog
				open={confirm === "delete"}
				title={t("admin.letters.editor.deleteTitle")}
				message={t("admin.letters.editor.deleteMessage")}
				loading={busy === "delete"}
				onConfirm={remove}
				onCancel={() => setConfirm(null)}
			/>
		</AdminDetailPage>
	);
}

function toDraft(letter: Letter): LetterDraft {
	return { date: letter.date, content: letter.content, fieldValues: letter.fieldValues };
}

/** The subject with its blanks filled, for the title and the file name. */
function subjectOf(draft: LetterDraft): string {
	const fields = new Map(draft.content.fields.map((f) => [f.key, f]));
	return (draft.content.subject ?? "").replace(
		/\{\{\s*([\p{L}\p{N}_]+)\s*\}\}/gu,
		(_, key: string) => {
			const value = draft.fieldValues[key]?.trim();
			return value || `[${fields.get(key)?.label ?? key}]`;
		},
	);
}
