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
		<div className="mb-4 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">
			{message}
		</div>
	);
}
