import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TeamStaffMember } from "@/api/coachTeams";
import { StaffMemberCard } from "./StaffMemberCard";

afterEach(cleanup);

const member: TeamStaffMember = {
	coachId: "c1",
	name: "Rita Gomes",
	kind: "STAFF",
	phone: "912345678",
	photoUrl: null,
	functions: [
		{ function: "FISIOTERAPEUTA", label: null },
		{ function: "OUTRO", label: "Scout" },
	],
	roles: [
		{ function: "FISIOTERAPEUTA", label: null },
		{ function: "OUTRO", label: "Scout" },
	],
};

function show(overrides: { isSelf?: boolean; member?: TeamStaffMember } = {}) {
	const onEditFunctions = vi.fn();
	const onRemove = vi.fn();
	render(
		<ul>
			<StaffMemberCard
				member={overrides.member ?? member}
				isSelf={overrides.isSelf ?? false}
				onEditFunctions={onEditFunctions}
				onRemove={onRemove}
			/>
		</ul>,
	);
	return { onEditFunctions, onRemove };
}

describe("StaffMemberCard", () => {
	it("lists every function, naming 'Outro' by its label", () => {
		show();
		expect(screen.getByText("Fisioterapeuta")).toBeInTheDocument();
		expect(screen.getByText("Scout")).toBeInTheDocument();
		expect(screen.queryByText("Outro")).not.toBeInTheDocument();
	});

	it("says when the person has no login", () => {
		show();
		expect(screen.getByText("Sem acesso à app")).toBeInTheDocument();
	});

	it("marks the signed-in coach and offers no way to remove themselves", () => {
		show({ isSelf: true, member: { ...member, kind: "COACH" } });
		expect(screen.getByText("Você")).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: /Remover da equipa/ })).not.toBeInTheDocument();
	});

	it("reports the edit and remove actions", async () => {
		const { onEditFunctions, onRemove } = show();
		await userEvent.click(screen.getByRole("button", { name: "Alterar funções" }));
		await userEvent.click(screen.getByRole("button", { name: "Remover da equipa: Rita Gomes" }));
		expect(onEditFunctions).toHaveBeenCalledOnce();
		expect(onRemove).toHaveBeenCalledOnce();
	});
});
