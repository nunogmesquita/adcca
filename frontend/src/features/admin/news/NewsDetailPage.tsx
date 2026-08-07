import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { deleteNewsArticle, fetchAdminNewsArticle, type NewsArticle } from "@/api/news";
import { ConfirmDialog } from "@/components/ui";
import { AdminDetailPage } from "@/features/admin/shared/AdminDetailPage";
import { DetailSection } from "@/features/admin/shared/DetailSection";
import { t } from "@/i18n";
import { NewsForm } from "./NewsForm";
import { formatNewsDate, VisibilityBadge } from "./news.config";

export function NewsDetailPage() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const [article, setArticle] = useState<NewsArticle | null>(null);
	const [loading, setLoading] = useState(true);
	const [editing, setEditing] = useState(false);
	const [deleting, setDeleting] = useState(false);
	const [showDeleteDialog, setShowDeleteDialog] = useState(false);
	const [error, setError] = useState<string | null>(null);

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

	if (loading) return <p className="text-sm text-text-light">{t("common.loading")}</p>;

	if (error || !article) {
		return (
			<div>
				<button
					type="button"
					onClick={() => navigate("/admin/noticias")}
					className="mb-4 cursor-pointer text-sm text-primary hover:underline"
				>
					← {t("admin.news.backToNews")}
				</button>
				<p className="text-sm text-red-600">{error ?? t("admin.news.notFound")}</p>
			</div>
		);
	}

	if (editing) {
		return (
			<NewsForm
				article={article}
				onSaved={(updatedArticle) => {
					setArticle(updatedArticle);
					setEditing(false);
				}}
				onCancel={() => setEditing(false)}
			/>
		);
	}

	return (
		<>
			<AdminDetailPage
				backLabel={t("admin.news.backToNews")}
				onBack={() => navigate("/admin/noticias")}
				title={article.title}
				subtitle={formatNewsDate(article.publishedAt)}
				avatarContent={
					article.imageUrl ? (
						<img src={article.imageUrl} alt="" className="h-20 w-20 rounded-lg object-cover" />
					) : undefined
				}
				onEdit={() => setEditing(true)}
				onDelete={() => setShowDeleteDialog(true)}
				error={error}
			>
				<div className="space-y-6">
					<DetailSection title={t("admin.news.detail.summary")}>
						<p className="whitespace-pre-wrap text-sm leading-6 text-gray-800">{article.summary}</p>
					</DetailSection>

					<DetailSection title={t("admin.news.detail.body")}>
						<p className="whitespace-pre-wrap text-sm leading-6 text-gray-800">{article.body}</p>
					</DetailSection>

					<DetailSection title={t("admin.news.detail.details")}>
						<dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
							<div>
								<dt className="text-xs font-medium uppercase tracking-wide text-text-light">
									{t("admin.news.detail.publishedAt")}
								</dt>
								<dd className="mt-1 text-sm text-gray-800">
									{formatNewsDate(article.publishedAt)}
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
				</div>
			</AdminDetailPage>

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
