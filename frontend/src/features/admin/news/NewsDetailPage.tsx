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
	HtmlContent,
	LoadingState,
	useSectionEdit,
} from "@/components/ui";
import { RichTextEditor } from "@/components/ui/RichTextEditor";
import { AdminDetailPage } from "@/features/admin/shared/AdminDetailPage";
import { t } from "@/i18n";
import { formatLongDate } from "@/utils/dateUtils";
import { validationMessages as msg } from "@/utils/validation";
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
	const [editError, setEditError] = useState<string | null>(null);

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
			.catch((err) => setError(err instanceof Error ? err.message : t("admin.news.errorLoading")))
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
			setError(err instanceof Error ? err.message : t("admin.news.errorDeleting"));
			setShowDeleteDialog(false);
		} finally {
			setDeleting(false);
		}
	}

	/** Saves a section's fields over the rest of the article; resolves true when it worked. */
	async function saveSection(changes: Partial<NewsArticleRequest>): Promise<boolean> {
		if (!article) return false;
		setEditError(null);
		try {
			setArticle(await updateNewsArticle(article.id, { ...toRequest(article), ...changes }));
			return true;
		} catch (err) {
			setEditError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("admin.news.form.saveAction") }),
			);
			return false;
		}
	}

	/** Saves with required text checked first, so an empty field keeps the dialog open. */
	function saveRequired(changes: Partial<NewsArticleRequest>, required: string[]) {
		if (required.some((v) => !v.trim())) {
			setEditError(msg.formHasErrors);
			return Promise.resolve(false);
		}
		return saveSection(changes);
	}

	function closeDialog(section: { close: () => void }) {
		section.close();
		setEditError(null);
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
	const editTitle = (section: string) =>
		t("common.editSection", { section: section.toLowerCase() });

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

			<EditDialog
				open={text.isOpen}
				title={editTitle(textTitle)}
				dirty={text.dirty}
				error={editError}
				maxWidth="max-w-2xl"
				onSave={() =>
					text.draft
						? saveRequired({ title: text.draft.title.trim(), summary: text.draft.summary.trim() }, [
								text.draft.title,
								text.draft.summary,
							])
						: Promise.resolve(false)
				}
				onClose={() => closeDialog(text)}
			>
				{text.draft && (
					<div className="grid grid-cols-1 gap-4">
						<Field
							label={t("admin.news.form.title")}
							value={text.draft.title}
							maxLength={200}
							onChange={(title) => text.draft && text.setDraft({ ...text.draft, title })}
							required
						/>
						<TextAreaField
							label={t("admin.news.form.summary")}
							value={text.draft.summary}
							maxLength={500}
							rows={3}
							onChange={(summary) => text.draft && text.setDraft({ ...text.draft, summary })}
						/>
					</div>
				)}
			</EditDialog>

			<EditDialog
				open={body.isOpen}
				title={editTitle(bodyTitle)}
				dirty={body.dirty}
				error={editError}
				maxWidth="max-w-3xl"
				onSave={() =>
					body.draft !== null
						? saveRequired({ body: body.draft.trim() }, [body.draft])
						: Promise.resolve(false)
				}
				onClose={() => closeDialog(body)}
			>
				{body.draft !== null && <RichTextEditor value={body.draft} onChange={body.setDraft} />}
			</EditDialog>

			<EditDialog
				open={details.isOpen}
				title={editTitle(detailsTitle)}
				dirty={details.dirty}
				error={editError}
				onSave={() =>
					details.draft
						? saveRequired(
								{
									publishedAt: details.draft.publishedAt,
									externalLink: details.draft.externalLink.trim() || null,
									visible: details.draft.visible,
								},
								[details.draft.publishedAt],
							)
						: Promise.resolve(false)
				}
				onClose={() => closeDialog(details)}
			>
				{details.draft && (
					<div className="grid grid-cols-1 gap-4">
						<Field
							label={t("admin.news.form.publishedAt")}
							type="date"
							value={details.draft.publishedAt}
							onChange={(publishedAt) =>
								details.draft && details.setDraft({ ...details.draft, publishedAt })
							}
							required
						/>
						<Field
							label={t("admin.news.form.externalLink")}
							type="url"
							value={details.draft.externalLink}
							placeholder={t("admin.news.form.externalLinkPlaceholder")}
							onChange={(externalLink) =>
								details.draft && details.setDraft({ ...details.draft, externalLink })
							}
						/>
						<CheckboxField
							label={t("admin.news.form.visible")}
							checked={details.draft.visible}
							onChange={(visible) =>
								details.draft && details.setDraft({ ...details.draft, visible })
							}
						/>
					</div>
				)}
			</EditDialog>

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
	const [error, setError] = useState<string | null>(null);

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
		setError(null);
	}

	async function save(): Promise<boolean> {
		setError(null);
		try {
			let imageDocumentId: string | null = removed ? null : article.imageDocumentId;
			if (file) {
				uploadedId.current ??= (await uploadNewsImage(article.id, file)).id;
				imageDocumentId = uploadedId.current;
			}
			onSaved(await updateNewsArticle(article.id, { ...toRequest(article), imageDocumentId }));
			// Saved: the upload now belongs to the article, so closing must not delete it.
			uploadedId.current = null;
			setFile(null);
			setRemoved(false);
			setPreview(null);
			return true;
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("admin.news.form.saveAction") }),
			);
			return false;
		}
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
				title={t("common.editSection", { section: title.toLowerCase() })}
				dirty={file !== null || removed}
				error={error}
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
