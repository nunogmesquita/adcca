#!/usr/bin/env node
// Appends a build traceability marker to dist/index.html:
//   <!-- version: <git-sha>, date: <iso-8601> -->
//
// The SHA is taken from GITHUB_SHA (set in CI) when available, otherwise from
// `git rev-parse HEAD`. Failures here must never break the build, so any error
// is logged and the script exits 0.

import { execSync } from "node:child_process";
import { appendFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const indexPath = resolve(process.cwd(), "dist", "index.html");

try {
	if (!existsSync(indexPath)) {
		console.warn(`[stamp-version] ${indexPath} not found; skipping version stamp.`);
		process.exit(0);
	}

	let sha = process.env.GITHUB_SHA;
	if (!sha) {
		try {
			sha = execSync("git rev-parse HEAD", { encoding: "utf8" }).trim();
		} catch {
			sha = "unknown";
		}
	}

	const date = new Date().toISOString();
	appendFileSync(indexPath, `\n<!-- version: ${sha}, date: ${date} -->\n`);
	console.log(`[stamp-version] Stamped dist/index.html with version ${sha} (${date}).`);
} catch (error) {
	console.warn(`[stamp-version] Failed to stamp version: ${error.message}`);
	process.exit(0);
}
