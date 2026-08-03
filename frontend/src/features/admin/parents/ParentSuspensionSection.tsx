import { SuspensionSection } from "@/features/admin/shared/SuspensionSection";

interface ParentSuspensionSectionProps {
	parentId: string;
}

export function ParentSuspensionSection({ parentId }: Readonly<ParentSuspensionSectionProps>) {
	return <SuspensionSection targetType="parent" targetId={parentId} />;
}
