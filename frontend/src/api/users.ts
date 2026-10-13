import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";

export type UserGroup = "ADMIN" | "COACH";
export type UserStatus = "ACTIVE" | "PENDING" | "DISABLED";

/** A Cognito account (admin or coach). `id` is the email, which the API addresses users by. */
export interface AppUser {
	id: string;
	email: string;
	name: string | null;
	groups: UserGroup[];
	status: UserStatus;
	createdAt: string | null;
	coachId: string | null;
}

const BASE = `${API_BASE_URL}/api/v1/admin/users`;

async function toUser(response: Response): Promise<AppUser> {
	const user = (await response.json()) as Omit<AppUser, "id">;
	return { ...user, id: user.email };
}

function userAction(email: string, path: string, method = "POST"): Promise<AppUser> {
	return authFetch(`${BASE}/${encodeURIComponent(email)}/${path}`, { method }).then(toUser);
}

export async function fetchUsers(): Promise<AppUser[]> {
	const response = await authFetch(BASE);
	const users = (await response.json()) as Omit<AppUser, "id">[];
	return users.map((u) => ({ ...u, id: u.email }));
}

export async function inviteAdmin(email: string): Promise<AppUser> {
	const response = await authFetch(`${BASE}/invite`, {
		method: "POST",
		body: JSON.stringify({ email }),
	});
	return toUser(response);
}

export const grantAdmin = (email: string) => userAction(email, "admin");
export const revokeAdmin = (email: string) => userAction(email, "admin", "DELETE");
export const disableUser = (email: string) => userAction(email, "disable");
export const enableUser = (email: string) => userAction(email, "enable");
export const resendInvite = (email: string) => userAction(email, "resend-invite");
