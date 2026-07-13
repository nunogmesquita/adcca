import type * as cdk from "aws-cdk-lib";

export const AWS_ACCOUNT = "600696219223";
export const AWS_REGION = "eu-west-1";

export const env: cdk.Environment = {
	account: AWS_ACCOUNT,
	region: AWS_REGION,
};
