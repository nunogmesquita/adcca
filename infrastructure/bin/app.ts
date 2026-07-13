#!/usr/bin/env node
import "source-map-support/register";
import * as cdk from "aws-cdk-lib";
import { BackendStack } from "../lib/backend-stack";
import { DatabaseStack } from "../lib/database-stack";
import { FrontendStack } from "../lib/frontend-stack";
import { NetworkStack } from "../lib/network-stack";

const app = new cdk.App();

const env: cdk.Environment = {
	account: process.env.CDK_DEFAULT_ACCOUNT,
	region: process.env.CDK_DEFAULT_REGION || "eu-west-1",
};

const network = new NetworkStack(app, "AdccaNetwork", { env });

const database = new DatabaseStack(app, "AdccaDatabase", {
	env,
	vpc: network.vpc,
	securityGroup: network.dbSecurityGroup,
});

new BackendStack(app, "AdccaBackend", {
	env,
	vpc: network.vpc,
	dbInstance: database.dbInstance,
	dbSecurityGroup: network.dbSecurityGroup,
});

new FrontendStack(app, "AdccaFrontend", { env });
