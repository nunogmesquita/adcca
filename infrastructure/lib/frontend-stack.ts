import * as cdk from "aws-cdk-lib";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as origins from "aws-cdk-lib/aws-cloudfront-origins";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as s3deploy from "aws-cdk-lib/aws-s3-deployment";
import type { Construct } from "constructs";

export class FrontendStack extends cdk.Stack {
	constructor(scope: Construct, id: string, props?: cdk.StackProps) {
		super(scope, id, props);

		// S3 bucket for static frontend files
		const bucket = new s3.Bucket(this, "FrontendBucket", {
			bucketName: `adcca-frontend-${this.account}`,
			blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
			removalPolicy: cdk.RemovalPolicy.DESTROY,
			autoDeleteObjects: true,
		});

		// CloudFront distribution
		const distribution = new cloudfront.Distribution(this, "Distribution", {
			defaultBehavior: {
				origin: origins.S3BucketOrigin.withOriginAccessControl(bucket),
				viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
				cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
			},
			defaultRootObject: "index.html",
			errorResponses: [
				{
					httpStatus: 403,
					responseHttpStatus: 200,
					responsePagePath: "/index.html",
					ttl: cdk.Duration.minutes(5),
				},
				{
					httpStatus: 404,
					responseHttpStatus: 200,
					responsePagePath: "/index.html",
					ttl: cdk.Duration.minutes(5),
				},
			],
		});

		// Deploy frontend files to S3
		new s3deploy.BucketDeployment(this, "DeployFrontend", {
			sources: [s3deploy.Source.asset("../frontend/dist")],
			destinationBucket: bucket,
			distribution,
			distributionPaths: ["/*"],
		});

		// Outputs
		new cdk.CfnOutput(this, "DistributionUrl", {
			value: `https://${distribution.distributionDomainName}`,
			description: "CloudFront distribution URL",
		});

		new cdk.CfnOutput(this, "BucketName", {
			value: bucket.bucketName,
			description: "S3 bucket for frontend assets",
		});
	}
}
