import type { ReactNode } from "react";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { Button } from "./Button";
import { ICONS, Icon } from "./Icon";

interface DocumentRowProps {
	/** A Material Symbols name; defaults to the document icon. */
	icon?: string;
	/** "Cartão de Cidadão", "Exame médico"… */
	title: string;
	/** A line under the title, e.g. "Enviado a 02/09/2026" or "Sem documento". */
	detail?: string;
	/** A StatusBadge, e.g. the CC validity or the EMD status. */
	badge?: ReactNode;
	onDownload?: () => void;
	/** Upload a first file or replace the current one; the label follows `hasFile`. */
	onUpload?: () => void;
	hasFile?: boolean;
	onDelete?: () => void;
	/** Something that is not a button, e.g. a consent switch. */
	extra?: ReactNode;
}

/**
 * One document of a record, the same in every portal: icon, name, detail, status, then the actions
 * always in the same order (Descarregar · Enviar/Substituir · Eliminar). On phones the actions wrap
 * under the name. Upload and delete are hidden on read-only pages.
 */
export function DocumentRow({
	icon = ICONS.document,
	title,
	detail,
	badge,
	onDownload,
	onUpload,
	hasFile = false,
	onDelete,
	extra,
}: Readonly<DocumentRowProps>) {
	const readOnly = useReadOnly();
	const canUpload = onUpload && !readOnly;
	const canDelete = onDelete && hasFile && !readOnly;
	return (
		<li className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
			<Icon name={icon} className="text-on-surface-variant" />
			<div className="min-w-0 flex-[1_1_12rem]">
				<p className="text-sm font-medium text-on-surface">{title}</p>
				{detail && <p className="text-xs text-text-light">{detail}</p>}
			</div>
			{badge}
			{(onDownload || canUpload || canDelete || extra) && (
				<div className="flex flex-wrap items-center gap-1">
					{onDownload && hasFile && (
						<Button variant="ghost" size="sm" onClick={onDownload}>
							<Icon name={ICONS.download} size={18} />
							{t("common.download")}
						</Button>
					)}
					{canUpload && (
						<Button variant="ghost" size="sm" onClick={onUpload}>
							<Icon name={ICONS.upload} size={18} />
							{hasFile ? t("common.document.replace") : t("common.document.send")}
						</Button>
					)}
					{canDelete && (
						<Button
							variant="ghost"
							size="sm"
							onClick={onDelete}
							className="text-status-danger-text hover:text-status-danger-text"
						>
							<Icon name={ICONS.delete} size={18} />
							{t("common.delete")}
						</Button>
					)}
					{extra}
				</div>
			)}
		</li>
	);
}

/** The list that holds DocumentRows, with dividers between them. */
export function DocumentList({ children }: Readonly<{ children: ReactNode }>) {
	return <ul className="divide-y divide-border">{children}</ul>;
}
