import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { sql } from "./backend";

const API = process.env.E2E_API_URL ?? "http://localhost:8080";

/** The Cognito client id built into the bundle, which names the session's storage keys. */
function clientId(): string {
	const env = readFileSync(new URL("../../frontend/.env.production", import.meta.url), "utf8");
	return /^VITE_COGNITO_CLIENT_ID=(.*)$/m.exec(env)?.[1]?.trim() || "PLACEHOLDER";
}

/** An unsigned token: the local backend doesn't read it, only the frontend's session check does. */
function token(claims: Record<string, unknown>): string {
	const encode = (part: object) => Buffer.from(JSON.stringify(part)).toString("base64url");
	return `${encode({ alg: "none" })}.${encode(claims)}.e2e`;
}

/**
 * Opens the page signed in to the [group]'s panel. There is no Cognito in the e2e stack: its `local`
 * backend lets every call through as an admin, and takes the first coach as the caller when the coach
 * panel asks, so all this needs is a session the frontend accepts.
 */
async function signInAs(page: Page, group: "ADMIN" | "COACH", user: string) {
	const now = Math.floor(Date.now() / 1000);
	const claims = {
		sub: user,
		email: `${user}@example.com`,
		name: group === "ADMIN" ? "Admin E2E" : "Treinador E2E",
		"cognito:groups": [group],
		iat: now,
		exp: now + 3600,
	};
	const prefix = `CognitoIdentityServiceProvider.${clientId()}`;
	const entries = {
		[`${prefix}.LastAuthUser`]: user,
		[`${prefix}.${user}.idToken`]: token(claims),
		[`${prefix}.${user}.accessToken`]: token(claims),
		[`${prefix}.${user}.refreshToken`]: "e2e",
		[`${prefix}.${user}.clockDrift`]: "0",
	};
	await page.addInitScript((session) => {
		for (const [key, value] of Object.entries(session)) window.localStorage.setItem(key, value);
	}, entries);
}

export const signInAsCoach = (page: Page) => signInAs(page, "COACH", "e2e-coach");

export const signInAsAdmin = (page: Page) => signInAs(page, "ADMIN", "e2e-admin");

export interface SeededTeam {
	teamId: string;
	name: string;
	/** Numbered Jogador 1, Jogador 2..., each with their shirt number and the guardian's consent. */
	athletes: { id: string; name: string }[];
	teamUrl: string;
}

/**
 * How the portal shows a player: first and last name only. The seeded "Jogador 3 ab12cd34" is
 * "Jogador ab12cd34" on screen.
 */
export function shortName(name: string): string {
	const parts = name.trim().split(/\s+/);
	return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1]}` : name;
}

/** A team of its own (futsal unless said), so specs running in parallel don't share a squad. */
export function seedCoachTeam(level: string, players: number, sport = "Futsal"): SeededTeam {
	const suffix = randomUUID().slice(0, 8);
	const season = sql("SELECT name FROM seasons WHERE is_active").trim();
	const activityId = randomUUID();
	const teamId = randomUUID();
	const name = `${level} ${suffix}`;
	const athletes = Array.from({ length: players }, (_, index) => ({
		id: randomUUID(),
		name: `Jogador ${index + 1} ${suffix}`,
	}));
	const parentId = randomUUID();
	sql(`
		UPDATE coaches SET profile_completed_at = NOW() WHERE profile_completed_at IS NULL;
		INSERT INTO activities (id, sport, level, season, schedule, price, location, birth_years, school_years, created_at, updated_at)
		VALUES ('${activityId}', '${sport}', '${level}', '${season}', '[]', 27.00, 'Pavilhão', '{2013}', '{ANO_7}', NOW(), NOW());
		INSERT INTO teams (id, name, schedule, activity_id, created_at, updated_at)
		VALUES ('${teamId}', '${name}', '[]', '${activityId}', NOW(), NOW());
		INSERT INTO team_coaches (team_id, coach_id) SELECT '${teamId}', id FROM coaches WHERE cognito_sub IS NOT NULL;
		INSERT INTO parents (id, name, email, phone, relation, whatsapp_consent, created_at, updated_at)
		VALUES ('${parentId}', 'Encarregado E2E', 'e2e.coach.${suffix}@example.com', '912345678', 'MAE', FALSE, NOW(), NOW());
		${athletes
			.map((athlete, index) => {
				const submissionId = randomUUID();
				return `
		INSERT INTO athletes (id, name, birth_date, gender, school_year, parent_id, created_at, updated_at)
		VALUES ('${athlete.id}', '${athlete.name}', '2013-05-10', 'M', 'ANO_7', '${parentId}', NOW(), NOW());
		INSERT INTO enrollment_submissions (id, athlete_id, parent_id, season, consent_cancel, consent_data, consent_image, created_at, updated_at)
		VALUES ('${submissionId}', '${athlete.id}', '${parentId}', '${season}', TRUE, TRUE, FALSE, NOW(), NOW());
		INSERT INTO enrollments (id, submission_id, athlete_id, activity_id, effective_start_date, created_at, updated_at)
		VALUES ('${randomUUID()}', '${submissionId}', '${athlete.id}', '${activityId}', CURRENT_DATE, NOW(), NOW());
		INSERT INTO team_athletes (team_id, athlete_id, jersey_number) VALUES ('${teamId}', '${athlete.id}', ${index + 1});`;
			})
			.join("")}
	`);
	return { teamId, name, athletes, teamUrl: `/treinador/equipas/${teamId}` };
}

async function api(path: string, method: string, body: unknown) {
	const response = await fetch(`${API}/api/v1/admin/coaches/my-teams/${path}`, {
		method,
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body),
	});
	if (!response.ok)
		throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`);
	return response.json();
}

function at(daysFromNow: number, hour: number): string {
	const date = new Date(Date.now() + daysFromNow * 86_400_000);
	date.setHours(hour, 0, 0, 0);
	return date.toISOString();
}

/** A finished training, ready for its attendance. */
export async function seedTraining(team: SeededTeam): Promise<string> {
	const event = await api(`${team.teamId}/calendar/events`, "POST", {
		type: "TRAINING",
		startsAt: at(-1, 19),
		endsAt: at(-1, 20),
	});
	return event.id;
}

/** The opponent club with this name, created the first time it is asked for. */
function clubId(name: string): string {
	const key = name.trim().toLowerCase().replace(/'/g, "''");
	const safe = name.trim().replace(/'/g, "''");
	return sql(
		`INSERT INTO opponent_clubs (id, name, name_key, created_at, updated_at)
		VALUES ('${randomUUID()}', '${safe}', '${key}', NOW(), NOW())
		ON CONFLICT (name_key) DO UPDATE SET name = EXCLUDED.name RETURNING id;`,
	)
		.trim()
		.split("\n")[0] as string;
}

/** A game with [called] on the call-up. */
export async function seedGame(
	team: SeededTeam,
	daysFromNow: number,
	called: readonly { id: string }[],
	opponent = "CD Monte",
): Promise<string> {
	const start = at(daysFromNow, 15);
	const event = await api(`${team.teamId}/calendar/events`, "POST", {
		type: "GAME",
		startsAt: start,
		endsAt: at(daysFromNow, 16),
		game: {
			homeAway: "HOME",
			opponentClubId: clubId(opponent),
			official: true,
			halfMinutes: 20,
			analysisMode: "SIMPLE",
		},
	});
	await api(`${team.teamId}/calendar/events/${event.id}/call-up`, "PUT", {
		maxPlayers: 14,
		players: called.map(({ id }) => ({ athleteId: id })),
	});
	return event.id;
}
