import type React from "react";
import { useEffect, useState } from "react";
import { deleteDocument } from "@/api/documents";
import {
	createNewsArticle,
	deleteNewsArticle,
	type NewsArticle,
	type NewsArticleRequest,
	updateNewsArticle,
	uploadNewsImage,
} from "@/api/news";
import { FileField } from "@/components/form";
import { DateInput } from "@/components/form/DateInput";
import { RichTextEditor } from "@/components/ui/RichTextEditor";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";

interface NewsFormProps {
	onSaved: (article: NewsArticle) => void;
	onCancel: () => void;
}

/** Creates a news article; an existing one is edited section by section on its detail page. */
export function NewsForm({ onSaved, onCancel }: Readonly<NewsFormProps>) {
	const [title, setTitle] = useState("");
	const [summary, setSummary] = useState("");
	const [body, setBody] = useState("");
	const [publishedAt, setPublishedAt] = useState(todayIso());
	const [externalLink, setExternalLink] = useState("");
	const [visible, setVisible] = useState(true);
	const [imageUrl, setImageUrl] = useState<string | null>(null);
	const [selectedImage, setSelectedImage] = useState<File | null>(null);
	const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);
	const [draftArticle, setDraftArticle] = useState<NewsArticle | null>(null);
	const [uploadedImageDocumentId, setUploadedImageDocumentId] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		return () => {
			if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
		};
	}, [previewObjectUrl]);

	function buildRequest(imageId: string | null, requestVisible = visible): NewsArticleRequest {
		return {
			title: title.trim(),
			summary: summary.trim(),
			body: body.trim(),
			imageDocumentId: imageId,
			externalLink: externalLink.trim() || null,
			visible: requestVisible,
			publishedAt,
		};
	}

	async function handleSubmit(event: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		event.preventDefault();
		setLoading(true);
		setError(null);

		try {
			let targetArticle = draftArticle;
			if (!targetArticle) {
				if (!selectedImage) {
					onSaved(await createNewsArticle(buildRequest(null)));
					return;
				}
				targetArticle = await createNewsArticle(buildRequest(null, false));
				setDraftArticle(targetArticle);
			}

			let nextImageDocumentId: string | null = null;
			if (selectedImage) {
				if (uploadedImageDocumentId) {
					nextImageDocumentId = uploadedImageDocumentId;
				} else {
					const document = await uploadNewsImage(targetArticle.id, selectedImage);
					nextImageDocumentId = document.id;
					setUploadedImageDocumentId(document.id);
				}
			}

			const saved = await updateNewsArticle(targetArticle.id, buildRequest(nextImageDocumentId));
			setDraftArticle(null);
			setUploadedImageDocumentId(null);
			onSaved(saved);
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("admin.news.form.saveAction") }),
			);
		} finally {
			setLoading(false);
		}
	}

	function discardUploadedCandidate() {
		if (uploadedImageDocumentId) void deleteDocument(uploadedImageDocumentId);
		setUploadedImageDocumentId(null);
	}

	function handleImageChange(file: File) {
		discardUploadedCandidate();
		setSelectedImage(file);
		const objectUrl = URL.createObjectURL(file);
		setPreviewObjectUrl(objectUrl);
		setImageUrl(objectUrl);
	}

	function removeImage() {
		discardUploadedCandidate();
		setSelectedImage(null);
		setPreviewObjectUrl(null);
		setImageUrl(null);
	}

	async function handleCancel() {
		const cleanup: Promise<void>[] = [];
		if (uploadedImageDocumentId) cleanup.push(deleteDocument(uploadedImageDocumentId));
		if (draftArticle) cleanup.push(deleteNewsArticle(draftArticle.id));
		await Promise.all(cleanup).catch(() => {});
		onCancel();
	}

	return (
		<AdminEntityForm
			title={t("admin.news.createTitle")}
			backLabel={t("admin.news.backToNews")}
			onBack={handleCancel}
			onSubmit={handleSubmit}
			submitLabel={t("admin.news.createLabel")}
			loading={loading}
			error={error}
		>
			<section className="rounded-xl border border-border bg-surface p-5">
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<label className="sm:col-span-2">
						<span className="mb-1 block text-sm font-medium text-on-surface">
							{t("admin.news.form.title")} {t("common.required")}
						</span>
						<input
							value={title}
							onChange={(event) => setTitle(event.target.value)}
							required
							maxLength={200}
							className="w-full rounded border border-outline bg-surface px-3 py-2.5 text-sm text-on-surface focus:border-on-surface focus:outline-none"
						/>
					</label>

					<label className="sm:col-span-2">
						<span className="mb-1 block text-sm font-medium text-on-surface">
							{t("admin.news.form.summary")} {t("common.required")}
						</span>
						<textarea
							value={summary}
							onChange={(event) => setSummary(event.target.value)}
							required
							maxLength={500}
							rows={3}
							className="w-full rounded border border-outline bg-surface px-3 py-2.5 text-sm text-on-surface focus:border-on-surface focus:outline-none"
						/>
					</label>

					<div className="sm:col-span-2">
						<span className="mb-1 block text-sm font-medium text-on-surface">
							{t("admin.news.form.body")} {t("common.required")}
						</span>
						<RichTextEditor value={body} onChange={setBody} />
					</div>

					<label>
						<span className="mb-1 block text-sm font-medium text-on-surface">
							{t("admin.news.form.publishedAt")} {t("common.required")}
						</span>
						<DateInput
							value={publishedAt}
							onChange={(event) => setPublishedAt(event.target.value)}
							required
							className="w-full rounded border border-outline bg-surface px-3 py-2.5 text-sm text-on-surface focus:border-on-surface focus:outline-none"
						/>
					</label>

					<label>
						<span className="mb-1 block text-sm font-medium text-on-surface">
							{t("admin.news.form.externalLink")}
						</span>
						<input
							type="url"
							value={externalLink}
							onChange={(event) => setExternalLink(event.target.value)}
							placeholder={t("admin.news.form.externalLinkPlaceholder")}
							className="w-full rounded border border-outline bg-surface px-3 py-2.5 text-sm text-on-surface focus:border-on-surface focus:outline-none"
						/>
					</label>
				</div>
			</section>

			<section className="rounded-xl border border-border bg-surface p-5">
				<h2 className="mb-4 text-base font-semibold text-on-surface">
					{t("admin.news.form.image")}
				</h2>
				<FileField
					label={t("admin.news.form.image")}
					kind="image"
					current={imageUrl ? { url: imageUrl, name: selectedImage?.name } : null}
					onPick={handleImageChange}
					onRemove={removeImage}
					previewAlt={t("admin.news.form.imagePreview")}
				/>
			</section>

			<label className="flex w-fit cursor-pointer items-center gap-2 text-sm font-medium text-on-surface">
				<input
					type="checkbox"
					checked={visible}
					onChange={(event) => setVisible(event.target.checked)}
				/>
				{t("admin.news.form.visible")}
			</label>
		</AdminEntityForm>
	);
}
