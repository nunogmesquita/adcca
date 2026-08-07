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
import { Button } from "@/components/ui";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { t } from "@/i18n";

interface NewsFormProps {
	article?: NewsArticle;
	onSaved: (article: NewsArticle) => void;
	onCancel: () => void;
}

function today() {
	return new Date().toISOString().slice(0, 10);
}

export function NewsForm({ article, onSaved, onCancel }: Readonly<NewsFormProps>) {
	const editing = article !== undefined;
	const [title, setTitle] = useState(article?.title ?? "");
	const [summary, setSummary] = useState(article?.summary ?? "");
	const [body, setBody] = useState(article?.body ?? "");
	const [publishedAt, setPublishedAt] = useState(article?.publishedAt ?? today());
	const [externalLink, setExternalLink] = useState(article?.externalLink ?? "");
	const [visible, setVisible] = useState(article?.visible ?? true);
	const [imageDocumentId, setImageDocumentId] = useState<string | null>(
		article?.imageDocumentId ?? null,
	);
	const [imageUrl, setImageUrl] = useState(article?.imageUrl ?? null);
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
			let targetArticle = article ?? draftArticle;
			if (!targetArticle) {
				if (!selectedImage) {
					onSaved(await createNewsArticle(buildRequest(null)));
					return;
				}
				targetArticle = await createNewsArticle(buildRequest(null, false));
				setDraftArticle(targetArticle);
			}

			let nextImageDocumentId = imageDocumentId;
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

	function handleImageChange(event: React.ChangeEvent<HTMLInputElement>) {
		const [file] = event.target.files ?? [];
		if (!file) return;
		discardUploadedCandidate();
		setSelectedImage(file);
		setImageDocumentId(null);
		const objectUrl = URL.createObjectURL(file);
		setPreviewObjectUrl(objectUrl);
		setImageUrl(objectUrl);
	}

	function removeImage() {
		discardUploadedCandidate();
		setSelectedImage(null);
		setImageDocumentId(null);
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
			title={t(editing ? "admin.news.editTitle" : "admin.news.createTitle")}
			backLabel={t("admin.news.backToNews")}
			onBack={handleCancel}
			onSubmit={handleSubmit}
			submitLabel={t(editing ? "admin.news.saveLabel" : "admin.news.createLabel")}
			loading={loading}
			error={error}
		>
			<section className="rounded-xl border border-border bg-white p-5">
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<label className="sm:col-span-2">
						<span className="mb-1 block text-sm font-medium text-gray-800">
							{t("admin.news.form.title")} {t("common.required")}
						</span>
						<input
							value={title}
							onChange={(event) => setTitle(event.target.value)}
							required
							maxLength={200}
							className="w-full rounded border border-outline bg-surface px-3 py-2.5 text-sm text-on-surface focus:border-primary focus:outline-none"
						/>
					</label>

					<label className="sm:col-span-2">
						<span className="mb-1 block text-sm font-medium text-gray-800">
							{t("admin.news.form.summary")} {t("common.required")}
						</span>
						<textarea
							value={summary}
							onChange={(event) => setSummary(event.target.value)}
							required
							maxLength={500}
							rows={3}
							className="w-full rounded border border-outline bg-surface px-3 py-2.5 text-sm text-on-surface focus:border-primary focus:outline-none"
						/>
					</label>

					<label className="sm:col-span-2">
						<span className="mb-1 block text-sm font-medium text-gray-800">
							{t("admin.news.form.body")} {t("common.required")}
						</span>
						<textarea
							value={body}
							onChange={(event) => setBody(event.target.value)}
							required
							rows={12}
							className="w-full rounded border border-outline bg-surface px-3 py-2.5 text-sm text-on-surface focus:border-primary focus:outline-none"
						/>
					</label>

					<label>
						<span className="mb-1 block text-sm font-medium text-gray-800">
							{t("admin.news.form.publishedAt")} {t("common.required")}
						</span>
						<input
							type="date"
							value={publishedAt}
							onChange={(event) => setPublishedAt(event.target.value)}
							required
							className="w-full rounded border border-outline bg-surface px-3 py-2.5 text-sm text-on-surface focus:border-primary focus:outline-none"
						/>
					</label>

					<label>
						<span className="mb-1 block text-sm font-medium text-gray-800">
							{t("admin.news.form.externalLink")}
						</span>
						<input
							type="url"
							value={externalLink}
							onChange={(event) => setExternalLink(event.target.value)}
							placeholder={t("admin.news.form.externalLinkPlaceholder")}
							className="w-full rounded border border-outline bg-surface px-3 py-2.5 text-sm text-on-surface focus:border-primary focus:outline-none"
						/>
					</label>
				</div>
			</section>

			<section className="rounded-xl border border-border bg-white p-5">
				<h2 className="mb-4 text-base font-semibold text-gray-800">{t("admin.news.form.image")}</h2>
				{imageUrl && (
					<div className="mb-4 max-w-md">
						<img
							src={imageUrl}
							alt={t("admin.news.form.imagePreview")}
							className="max-h-56 w-full rounded-lg object-cover"
						/>
					</div>
				)}
				<div className="flex flex-wrap items-center gap-3">
					<label className="cursor-pointer border border-outline bg-surface px-3 py-2 text-xs font-semibold uppercase tracking-widest text-on-surface hover:bg-surface-dim">
						{selectedImage ? t("common.replace") : t("admin.news.form.selectImage")}
						<input
							type="file"
							accept="image/jpeg,image/png,image/webp"
							onChange={handleImageChange}
							className="sr-only"
						/>
					</label>
					{imageUrl && (
						<Button type="button" variant="outline" size="sm" onClick={removeImage}>
							{t("admin.news.form.removeImage")}
						</Button>
					)}
					{selectedImage && <span className="text-sm text-text-light">{selectedImage.name}</span>}
				</div>
				<p className="mt-2 text-xs text-text-light">{t("admin.news.form.imageHint")}</p>
			</section>

			<label className="flex w-fit cursor-pointer items-center gap-2 text-sm font-medium text-gray-800">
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
