import type { ReactNode } from "react";

interface AdminDetailPageProps {
	/** Back button label, e.g. "Voltar à equipa técnica" */
	backLabel: string;
	onBack: () => void;
	/** Entity name displayed in header */
	title: string;
	/** Optional subtitle below title */
	subtitle?: string;
	/** First letter or icon for the avatar circle */
	avatarInitial?: string;
	/** Show edit/delete action buttons */
	editing?: boolean;
	onEdit?: () => void;
	onCancelEdit?: () => void;
	onSave?: () => void;
	onDelete?: () => void;
	saving?: boolean;
	/** Extra action buttons (e.g. PDF download) */
	extraActions?: ReactNode;
	/** Error message */
	error?: string | null;
	children: ReactNode;
}

/**
 * Shared layout wrapper for all admin detail pages.
 * Provides consistent back link, action buttons, avatar header, and error display.
 */
export function AdminDetailPage({
	backLabel,
	onBack,
	title,
	subtitle,
	avatarInitial,
	editing = false,
	onEdit,
	onCancelEdit,
	onSave,
	onDelete,
	saving = false,
	extraActions,
	error,
	children,
}: AdminDetailPageProps) {
	return (
		<div className="max-w-4xl">
			{/* Back + Actions */}
			<div className="flex items-center justify-between mb-6">
				<button
					type="button"
					onClick={onBack}
					className="text-sm text-primary hover:underline cursor-pointer"
				>
					← {backLabel}
				</button>
				{!editing ? (
					<div className="flex gap-2">
						{extraActions}
						{onEdit && (
							<button
								type="button"
								onClick={onEdit}
								className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark cursor-pointer"
							>
								Editar
							</button>
						)}
						{onDelete && (
							<button
								type="button"
								onClick={onDelete}
								className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
							>
								Eliminar
							</button>
						)}
					</div>
				) : (
					<div className="flex gap-2">
						{onCancelEdit && (
							<button
								type="button"
								onClick={onCancelEdit}
								className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-text-light hover:text-text cursor-pointer"
							>
								Cancelar
							</button>
						)}
						{onSave && (
							<button
								type="button"
								onClick={onSave}
								disabled={saving}
								className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-50 cursor-pointer"
							>
								{saving ? "A guardar..." : "Guardar"}
							</button>
						)}
					</div>
				)}
			</div>

			{error && <p className="mb-4 text-sm text-red-600">{error}</p>}

			{/* Header with avatar */}
			{(avatarInitial || title) && (
				<div className="flex items-start gap-6 mb-8">
					{avatarInitial && (
						<div className="h-24 w-24 shrink-0 rounded-full bg-gray-200 flex items-center justify-center text-2xl font-semibold text-gray-500">
							{avatarInitial}
						</div>
					)}
					<div>
						<h1 className="text-2xl font-semibold text-gray-800">{title}</h1>
						{subtitle && <p className="mt-1 text-sm text-text-light">{subtitle}</p>}
					</div>
				</div>
			)}

			{children}
		</div>
	);
}
