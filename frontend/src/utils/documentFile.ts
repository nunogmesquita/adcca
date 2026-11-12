import { t } from "@/i18n";

/**
 * What a picker takes. Every upload in the app uses one of these, so the same kind of file is
 * checked, described and refused the same way everywhere.
 *
 * - document: a Cartão de Cidadão, a certificate, an invoice; printed, so no WebP.
 * - image: a news image, a kit picture, an exercise diagram.
 * - photo: a person's photo; printed on sheets, so JPG or PNG only.
 * - pdf: a whole manual shared in Documentação.
 */
export type FileKind = "document" | "image" | "photo" | "pdf";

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

export const MAX_DOCUMENT_MB = FILE_RULES.document.maxMb;

/** Why a file cannot be uploaded as a document, in words for the user; null when it can. */
export function documentFileProblem(file: File): string | null {
	return fileProblem(file, "document");
}

/** Why a file cannot be shared as a PDF, in words for the user; null when it can. */
export function sharedPdfProblem(file: File): string | null {
	return fileProblem(file, "pdf");
}
