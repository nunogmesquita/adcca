import { t } from "@/i18n";

/**
 * What a picker takes. Every upload in the app uses one of these, so the same kind of file is
 * checked, described and refused the same way everywhere.
 *
 * - document: a Cartão de Cidadão, a certificate, an invoice; printed, so no WebP.
 * - image: a news image, a kit picture, an exercise diagram.
 * - photo: a person's photo; printed on sheets, so JPG or PNG only.
 * - pdf: a whole manual shared in Documentação.
 * - media: a team gallery photo (shrunk in the browser before it goes) or video (sent as it is).
 */
export type FileKind = "document" | "image" | "photo" | "pdf" | "media";

interface FileRule {
	/** MIME types the server takes. */
	readonly types: readonly string[];
	/** The file picker's `accept`. */
	readonly accept: string;
	readonly maxMb: number;
}

export const FILE_RULES: Record<FileKind, FileRule> = {
	document: {
		types: ["image/jpeg", "image/png", "application/pdf"],
		accept: "image/jpeg,image/png,application/pdf,.jpg,.jpeg,.png,.pdf",
		maxMb: 10,
	},
	image: {
		types: ["image/jpeg", "image/png", "image/webp"],
		accept: "image/jpeg,image/png,image/webp",
		maxMb: 10,
	},
	photo: {
		types: ["image/jpeg", "image/png"],
		accept: "image/jpeg,image/png",
		maxMb: 10,
	},
	pdf: {
		types: ["application/pdf"],
		accept: "application/pdf,.pdf",
		maxMb: 25,
	},
	media: {
		types: [
			"image/jpeg",
			"image/png",
			"image/webp",
			"image/heic",
			"image/heif",
			"video/mp4",
			"video/quicktime",
			"video/webm",
		],
		// image/* lets iPhones hand over a JPEG copy of a HEIC photo.
		accept: "image/*,video/mp4,video/quicktime,video/webm,.mov",
		maxMb: 500,
	},
};

/** "JPG, PNG ou PDF", in words for the user. */
export function fileFormats(kind: FileKind): string {
	return t(`components.files.formats.${kind}`);
}

/** "JPG, PNG ou PDF, até 10 MB.", shown under every picker. */
export function fileHint(kind: FileKind): string {
	return t("components.files.hint", {
		formats: fileFormats(kind),
		maxSize: FILE_RULES[kind].maxMb,
	});
}

/** True when the kind takes images, so an image can be pasted into its picker. */
export function takesImages(kind: FileKind): boolean {
	return FILE_RULES[kind].types.some((type) => type.startsWith("image/"));
}

/** Why a file cannot be used as this kind, in words for the user; null when it can. */
export function fileProblem(file: File, kind: FileKind): string | null {
	const rule = FILE_RULES[kind];
	if (!rule.types.includes(file.type)) {
		return t("components.files.unsupported", { formats: fileFormats(kind) });
	}
	if (file.size > rule.maxMb * 1024 * 1024) {
		return t("components.files.tooLarge", { maxSize: rule.maxMb });
	}
	return null;
}
