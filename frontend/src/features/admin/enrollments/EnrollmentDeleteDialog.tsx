import type { EnrollmentSubmissionAdmin } from "@/api/enrollments";
import { Button, Dialog, DialogFooter } from "@/components/ui";

interface EnrollmentDeleteDialogProps {
	enrollment: EnrollmentSubmissionAdmin;
	onConfirm: () => void;
	onCancel: () => void;
}

export function EnrollmentDeleteDialog({
	enrollment,
	onConfirm,
	onCancel,
}: Readonly<EnrollmentDeleteDialogProps>) {
	return (
		<Dialog open onClose={onCancel} title="Eliminar inscrição" maxWidth="max-w-md">
			<p className="text-sm text-text-light">
				Tem a certeza que pretende eliminar a inscrição de{" "}
				<strong>{enrollment.athlete.name}</strong>?
			</p>
			<p className="mt-1 text-xs text-text-light">
				Esta ação irá remover todas as atividades associadas a esta inscrição.
			</p>
			<DialogFooter>
				<Button variant="outline" onClick={onCancel}>
					Cancelar
				</Button>
				<Button variant="destructive" onClick={onConfirm}>
					Eliminar
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
