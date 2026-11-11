import type React from "react";
import { Button } from "@/components/ui";
import { t } from "@/i18n";

interface NewsImagePickerProps {
	/** The image shown: the saved one, or a preview of the chosen file. */
	imageUrl: string | null;
	/** The file chosen and not yet uploaded. */
	selectedFile: File | null;
	onSelect: (file: File) => void;
	onRemove: () => void;
}

/** Picks, previews and removes a news article's image, for the create form and the edit dialog. */
export function NewsImagePicker({
	imageUrl,
	selectedFile,
	onSelect,
	onRemove,
}: Readonly<NewsImagePickerProps>) {
	function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
		const [file] = event.target.files ?? [];
		if (file) onSelect(file);
	}

	return (
		<div>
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
					{selectedFile ? t("common.replace") : t("admin.news.form.selectImage")}
					<input
						type="file"
						accept="image/jpeg,image/png,image/webp"
						onChange={handleChange}
						className="sr-only"
					/>
				</label>
				{imageUrl && (
					<Button type="button" variant="outline" size="sm" onClick={onRemove}>
						{t("admin.news.form.removeImage")}
					</Button>
				)}
				{selectedFile && (
					<span className="min-w-0 max-w-full break-all text-sm text-text-light">
						{selectedFile.name}
					</span>
				)}
			</div>
			<p className="mt-2 text-xs text-text-light">{t("admin.news.form.imageHint")}</p>
		</div>
	);
}
