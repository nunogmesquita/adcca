import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { deleteDocument } from "@/api/documents";
import {
	deleteNewsArticle,
	fetchAdminNewsArticle,
	type NewsArticle,
	type NewsArticleRequest,
	updateNewsArticle,
	uploadNewsImage,
} from "@/api/news";
import { CheckboxField, Field, FileField, TextAreaField } from "@/components/form";
import {
	Alert,
	BackLink,
	ConfirmDialog,
	DetailSection,
	EditDialog,
	EmptyState,
	editTitle,
	HtmlContent,
	LoadingState,
	SectionEditDialog,
	useSectionEdit,
} from "@/components/ui";
import { RichTextEditor } from "@/components/ui/RichTextEditor";
import { AdminDetailPage } from "@/features/admin/shared/AdminDetailPage";
import { t } from "@/i18n";
import { formatLongDate } from "@/utils/dateUtils";
import { errorMessage } from "@/utils/errorMessage";
import { formProblem } from "@/utils/validation";
import { NewsImageConsentNotice } from "./NewsImageConsentNotice";
import { VisibilityBadge } from "./news.config";

/** The update request that keeps [article] as it is; a section overrides its own fields. */
function toRequest(article: NewsArticle): NewsArticleRequest {
	return {
		title: article.title,
		summary: article.summary,
		body: article.body,
		imageDocumentId: article.imageDocumentId,
		externalLink: article.externalLink,
		visible: article.visible,
		publishedAt: article.publishedAt,
	};
}

export function NewsDetailPage() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const [article, setArticle] = useState<NewsArticle | null>(null);
	const [loading, setLoading] = useState(true);
	const [deleting, setDeleting] = useState(false);
	const [showDeleteDialog, setShowDeleteDialog] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const text = useSectionEdit(article && { title: article.title, summary: article.summary });
	const body = useSectionEdit(article?.body ?? "");
	const details = useSectionEdit(
		article && {
			publishedAt: article.publishedAt,
			externalLink: article.externalLink ?? "",
			visible: article.visible,
		},
	);

	useEffect(() => {
		if (!id) return;
		setLoading(true);
		fetchAdminNewsArticle(id)
			.then(setArticle)
			.catch((err) => setError(errorMessage(err, t("admin.news.errorLoading"))))
			.finally(() => setLoading(false));
	}, [id]);

	async function handleDelete() {
		if (!article) return;
		setDeleting(true);
		setError(null);
		try {
			await deleteNewsArticle(article.id);
			navigate("/admin/noticias");
		} catch (err) {
			setError(errorMessage(err, t("admin.news.errorDeleting")));
			setShowDeleteDialog(false);
		} finally {
			setDeleting(false);
		}
	}

	/** Saves a section's fields over the rest of the article. */
	async function saveSection(changes: Partial<NewsArticleRequest>) {
		if (!article) return;
		setArticle(await updateNewsArticle(article.id, { ...toRequest(article), ...changes }));
	}

	if (loading) return <LoadingState />;

	if (error || !article) {
		return (
			<div>
				<BackLink onClick={() => navigate("/admin/noticias")} className="mb-4">
					{t("admin.news.backToNews")}
				</BackLink>
				<Alert>{error ?? t("admin.news.notFound")}</Alert>
			</div>
		);
	}

	const textTitle = t("admin.news.detail.summary");
	const bodyTitle = t("admin.news.detail.body");
	const imageTitle = t("admin.news.form.image");
	const detailsTitle = t("admin.news.detail.details");

	return (
		<>
			<AdminDetailPage
				backLabel={t("admin.news.backToNews")}
				onBack={() => navigate("/admin/noticias")}
				title={article.title}
				subtitle={formatLongDate(article.publishedAt)}
				avatarContent={
					article.imageUrl ? (
						<img src={article.imageUrl} alt="" className="h-20 w-20 rounded-lg object-cover" />
					) : undefined
				}
				onDelete={() => setShowDeleteDialog(true)}
				error={error}
			>
				<DetailSection title={textTitle} onEdit={text.open}>
					<p className="whitespace-pre-wrap text-sm leading-6 text-on-surface">{article.summary}</p>
				</DetailSection>

				<DetailSection title={bodyTitle} onEdit={body.open}>
					<HtmlContent html={article.body} />
				</DetailSection>

				<ImageSection article={article} onSaved={setArticle} title={imageTitle} />

				<DetailSection title={detailsTitle} onEdit={details.open}>
					<dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
						<div>
							<dt className="text-xs font-medium uppercase tracking-wide text-text-light">
								{t("admin.news.detail.publishedAt")}
							</dt>
							<dd className="mt-1 text-sm text-on-surface">
								{formatLongDate(article.publishedAt)}
							</dd>
						</div>
						<div>
							<dt className="text-xs font-medium uppercase tracking-wide text-text-light">
								{t("admin.news.detail.visibility")}
							</dt>
							<dd className="mt-1">
								<VisibilityBadge visible={article.visible} />
							</dd>
						</div>
						{article.externalLink && (
							<div className="sm:col-span-2">
								<dt className="text-xs font-medium uppercase tracking-wide text-text-light">
									{t("admin.news.detail.externalLink")}
								</dt>
								<dd className="mt-1">
									<a
										href={article.externalLink}
										target="_blank"
										rel="noreferrer"
										className="break-all text-sm text-primary hover:underline"
									>
										{article.externalLink}
									</a>
								</dd>
							</div>
						)}
					</dl>
				</DetailSection>
			</AdminDetailPage>

			<SectionEditDialog
				edit={text}
				title={editTitle(textTitle)}
				maxWidth="max-w-2xl"
				check={({ title, summary }) => formProblem([title, summary])}
				onSave={({ title, summary }) =>
					saveSection({ title: title.trim(), summary: summary.trim() })
				}
			>
				{(draft, setDraft) => (
					<div className="grid grid-cols-1 gap-4">
						<Field
							label={t("admin.news.form.title")}
							value={draft.title}
							maxLength={200}
							onChange={(title) => setDraft({ ...draft, title })}
							required
						/>
						<TextAreaField
							label={t("admin.news.form.summary")}
							value={draft.summary}
							maxLength={500}
							onChange={(summary) => setDraft({ ...draft, summary })}
						/>
					</div>
				)}
			</SectionEditDialog>

			<SectionEditDialog
				edit={body}
				title={editTitle(bodyTitle)}
				maxWidth="max-w-3xl"
				check={(draft) => formProblem([draft])}
				onSave={(draft) => saveSection({ body: draft.trim() })}
			>
				{(draft, setDraft) => <RichTextEditor value={draft} onChange={setDraft} />}
			</SectionEditDialog>

			<SectionEditDialog
				edit={details}
				title={editTitle(detailsTitle)}
				check={({ publishedAt }) => formProblem([publishedAt])}
				onSave={(draft) =>
					saveSection({ ...draft, externalLink: draft.externalLink.trim() || null })
				}
			>
				{(draft, setDraft) => (
					<div className="grid grid-cols-1 gap-4">
						<Field
							label={t("admin.news.form.publishedAt")}
							type="date"
							value={draft.publishedAt}
							onChange={(publishedAt) => setDraft({ ...draft, publishedAt })}
							required
						/>
						<Field
							label={t("admin.news.form.externalLink")}
							type="url"
							value={draft.externalLink}
							placeholder={t("admin.news.form.externalLinkPlaceholder")}
							onChange={(externalLink) => setDraft({ ...draft, externalLink })}
						/>
						<CheckboxField
							label={t("admin.news.form.visible")}
							checked={draft.visible}
							onChange={(visible) => setDraft({ ...draft, visible })}
						/>
					</div>
				)}
			</SectionEditDialog>

			<ConfirmDialog
				open={showDeleteDialog}
				title={t("admin.news.deleteTitle")}
				message={t("admin.news.deleteMessage", { title: article.title })}
				confirmLabel={t("common.delete")}
				loading={deleting}
				onConfirm={handleDelete}
				onCancel={() => setShowDeleteDialog(false)}
			/>
		</>
	);
}

/**
 * The article's image, replaced or removed in a dialog. A chosen file is uploaded on Guardar; if
 * the save then fails the upload is reused on the next try, and dropped when the dialog closes.
 */
function ImageSection({
	article,
	onSaved,
	title,
}: Readonly<{ article: NewsArticle; onSaved: (article: NewsArticle) => void; title: string }>) {
	const [open, setOpen] = useState(false);
	const [file, setFile] = useState<File | null>(null);
	const [removed, setRemoved] = useState(false);
	const [preview, setPreview] = useState<string | null>(null);
	// A ref, not state: the dialog closes right after a save, before a re-render.
	const uploadedId = useRef<string | null>(null);

	useEffect(() => {
		return () => {
			if (preview) URL.revokeObjectURL(preview);
		};
	}, [preview]);

	function dropUpload() {
		if (uploadedId.current) void deleteDocument(uploadedId.current).catch(() => {});
		uploadedId.current = null;
	}

	function choose(next: File) {
		dropUpload();
		setFile(next);
		setRemoved(false);
		setPreview(URL.createObjectURL(next));
	}

	function remove() {
		dropUpload();
		setFile(null);
		setRemoved(true);
		setPreview(null);
	}

	function close() {
		dropUpload();
		setOpen(false);
		setFile(null);
		setRemoved(false);
		setPreview(null);
	}

	async function save() {
		let imageDocumentId: string | null = removed ? null : article.imageDocumentId;
		if (file) {
			uploadedId.current ??= (await uploadNewsImage(article.id, file)).id;
			imageDocumentId = uploadedId.current;
		}
		onSaved(await updateNewsArticle(article.id, { ...toRequest(article), imageDocumentId }));
		// Saved: the upload now belongs to the article, so closing must not delete it.
		uploadedId.current = null;
	}

	const shownUrl = preview ?? (removed ? null : article.imageUrl);

	return (
		<>
			<DetailSection title={title} onEdit={() => setOpen(true)}>
				{article.imageUrl ? (
					<img
						src={article.imageUrl}
						alt={t("admin.news.form.imagePreview")}
						className="max-h-56 max-w-md rounded-lg object-cover"
					/>
				) : (
					<EmptyState variant="section" message={t("admin.news.detail.noImage")} />
				)}
			</DetailSection>
			<EditDialog
				open={open}
				title={editTitle(title)}
				dirty={file !== null || removed}
				onSave={save}
				onClose={close}
			>
				<FileField
					label={t("admin.news.form.image")}
					kind="image"
					current={shownUrl ? { url: shownUrl, name: file?.name } : null}
					onPick={choose}
					onRemove={remove}
					previewAlt={t("admin.news.form.imagePreview")}
				/>
				<NewsImageConsentNotice />
			</EditDialog>
		</>
	);
}
