interface FormErrorProps {
	message?: string | null;
}

/**
 * Consistent error banner for admin forms.
 * Renders nothing when message is falsy.
 */
export function FormError({ message }: Readonly<FormErrorProps>) {
	if (!message) return null;

	return (
		<div className="mb-4 rounded-lg border border-status-danger-text/30 bg-status-danger-bg p-3 text-sm text-status-danger-text">
			{message}
		</div>
	);
}
