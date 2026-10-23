import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";

/**
 * Container names from backend/docker-compose.yml. Overridable to run against a second stack
 * beside a running dev one.
 */
const BACKEND_CONTAINER = process.env.E2E_BACKEND_CONTAINER ?? "adcca-backend";
const POSTGRES_CONTAINER = process.env.E2E_POSTGRES_CONTAINER ?? "adcca-postgres";

function docker(...args: string[]): string {
	return execFileSync("docker", args, { encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] });
}

/** Runs SQL against the stack's database as the app user. */
export function sql(statement: string): string {
	return docker(
		"exec",
		POSTGRES_CONTAINER,
		"psql",
		"-U",
		"adcca",
		"-d",
		"adcca",
		"-v",
		"ON_ERROR_STOP=1",
		"-At",
		"-c",
		statement,
	);
}

/**
 * Reads the OTP the backend issued for [email] after [since]. Under the `local` profile emailing is
 * off and OtpService logs `[LOCAL DEV] OTP for <email> = <code>` instead.
 */
export async function readOtp(email: string, since: Date): Promise<string> {
	const pattern = new RegExp(`OTP for ${email.replace(/[.+]/g, "\\$&")} = (\\d+)`);
	let code: string | undefined;
	await expect
		.poll(
			() => {
				const logs = docker("logs", "--since", since.toISOString(), BACKEND_CONTAINER);
				code = pattern.exec(logs)?.[1];
				return code;
			},
			{ message: `OTP for ${email} in ${BACKEND_CONTAINER} logs`, timeout: 10_000 },
		)
		.toBeTruthy();
	return code as string;
}

/** A season that is not the active one, so its enrollments make an athlete renewable. */
const PAST_SEASON = "2025/2026";
const PAST_ACTIVITY_ID = "e2e00000-0000-0000-0000-000000000001";

export interface RenewableFamily {
	parentEmail: string;
	athleteName: string;
}

/**
 * Seeds a parent with one athlete whose only enrollment is in a past season, so it can be renewed.
 * The local seed enrolls everyone in the active season, and a fresh email per call keeps reruns
 * independent of the OTP request throttle.
 */
export function seedRenewableFamily(): RenewableFamily {
	const suffix = Date.now().toString(36);
	const parentId = randomUUID();
	const athleteId = randomUUID();
	const submissionId = randomUUID();
	const family = {
		parentEmail: `e2e.renewal.${suffix}@example.com`,
		athleteName: `Renovação E2E ${suffix}`,
	};
	sql(`
		INSERT INTO activities (id, sport, level, season, schedule, price, location, birth_years, school_years, created_at, updated_at)
		VALUES ('${PAST_ACTIVITY_ID}', 'Futsal', 'E2E', '${PAST_SEASON}', '[]', 27.00, 'Pavilhão', '{2016}', '{ANO_3}', NOW(), NOW())
		ON CONFLICT (id) DO NOTHING;
		INSERT INTO parents (id, name, email, phone, relation, whatsapp_consent, created_at, updated_at)
		VALUES ('${parentId}', 'Encarregado E2E', '${family.parentEmail}', '912345678', 'MAE', FALSE, NOW(), NOW());
		INSERT INTO athletes (id, name, birth_date, gender, school_year, parent_id, created_at, updated_at)
		VALUES ('${athleteId}', '${family.athleteName}', '2016-05-10', 'M', 'ANO_3', '${parentId}', NOW(), NOW());
		INSERT INTO enrollment_submissions (id, athlete_id, parent_id, season, consent_cancel, consent_data, consent_image, created_at, updated_at)
		VALUES ('${submissionId}', '${athleteId}', '${parentId}', '${PAST_SEASON}', TRUE, TRUE, FALSE, NOW(), NOW());
		INSERT INTO enrollments (id, submission_id, athlete_id, activity_id, effective_start_date, created_at, updated_at)
		VALUES ('${randomUUID()}', '${submissionId}', '${athleteId}', '${PAST_ACTIVITY_ID}', '2025-09-15', NOW(), NOW());
	`);
	return family;
}
