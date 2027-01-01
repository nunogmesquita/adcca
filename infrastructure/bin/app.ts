#!/usr/bin/env node
import * as cdk from "aws-cdk-lib";
import { AuthStack } from "../lib/auth-stack.ts";
import { BackendStack } from "../lib/backend-stack.ts";
import { BackupStack } from "../lib/backup-stack.ts";
import { BudgetStack } from "../lib/budget-stack.ts";
import { CicdStack } from "../lib/cicd-stack.ts";
import { AWS_ACCOUNT, env } from "../lib/config.ts";
import { DatabaseStack } from "../lib/database-stack.ts";
import { FrontendStack } from "../lib/frontend-stack.ts";
import { NetworkStack } from "../lib/network-stack.ts";
import { SecurityStack } from "../lib/security-stack.ts";
import { StorageStack } from "../lib/storage-stack.ts";

const app = new cdk.App();

// Safety guard: fail fast if deploying to the wrong account
const currentAccount = process.env.CDK_DEFAULT_ACCOUNT;
if (currentAccount && currentAccount !== AWS_ACCOUNT) {
	throw new Error(`Wrong AWS account! Expected ${AWS_ACCOUNT}, got ${currentAccount}. Check your AWS_PROFILE.`);
}

const network = new NetworkStack(app, "AdccaNetwork", { env });

// The SPA's public origin: the Cognito invitation link and the backend's CORS origin.
// Set once in cdk.json so CI and local deploys synthesize identically. It ends up in the
// EC2 user-data, so a deploy with a different value replaces the instance; change it in
// cdk.json when the site moves to adcca.pt.
const frontendUrl = app.node.tryGetContext("frontendUrl") as string | undefined;
if (!frontendUrl) {
	throw new Error("frontendUrl context is required (see cdk.json)");
}

// The API origin the SPA calls: the frontend's CSP allows it, and the server answers to no other host.
const apiUrl = app.node.tryGetContext("apiUrl") as string | undefined;
if (!apiUrl) {
	throw new Error("apiUrl context is required (see cdk.json)");
}

const auth = new AuthStack(app, "AdccaAuth", { env, frontendUrl });

const database = new DatabaseStack(app, "AdccaDatabase", {
	env,
	vpc: network.vpc,
	securityGroup: network.dbSecurityGroup,
});

const storage = new StorageStack(app, "AdccaStorage", { env, frontendUrl });

new BackendStack(app, "AdccaBackend", {
	env,
	vpc: network.vpc,
	dbInstance: database.dbInstance,
	dbSecurityGroup: network.dbSecurityGroup,
	userPool: auth.userPool,
	userPoolClient: auth.userPoolClient,
	documentsBucket: storage.documentsBucket,
	frontendUrl,
	apiUrl,
});

const frontend = new FrontendStack(app, "AdccaFrontend", { env, apiUrl });

new BudgetStack(app, "AdccaBudget", { env });

const security = new SecurityStack(app, "AdccaSecurity", { env });

new BackupStack(app, "AdccaBackup", {
	env,
	database: database.dbInstance,
	alertsTopic: security.alertsTopic,
});

new CicdStack(app, "AdccaCicd", { env, distribution: frontend.distribution });
