import * as cdk from "aws-cdk-lib";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as origins from "aws-cdk-lib/aws-cloudfront-origins";
import * as s3 from "aws-cdk-lib/aws-s3";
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

		// No BucketDeployment here, deliberately.
		//
		// It used to upload ../frontend/dist at deploy time, which was actively harmful:
		// the deploy workflow writes a placeholder index.html before `cdk deploy` (because
		// the asset has to exist at synth time), BucketDeployment defaults to prune: true,
		// and so every deploy deleted the live site and replaced it with the stub. The real
		// build was only synced back several minutes later, after the backend JAR build,
		// the arm64 image push and the container refresh. Net effect: a blank page in
		// production on every single deploy.
		//
		// The frontend is published by the explicit `aws s3 sync` + CloudFront invalidation
		// in .github/workflows/deploy.yml, which is also the only path that can bake the
		// correct VITE_* values (they come from stack outputs that do not exist until after
		// this stack is deployed).

		// Outputs
		new cdk.CfnOutput(this, "DistributionUrl", {
			value: `https://${distribution.distributionDomainName}`,
			description: "CloudFront distribution URL",
		});

		// Read by the deploy workflow to invalidate the cache after publishing.
		new cdk.CfnOutput(this, "DistributionId", {
			value: distribution.distributionId,
			description: "CloudFront distribution id",
		});

		new cdk.CfnOutput(this, "BucketName", {
			value: bucket.bucketName,
			description: "S3 bucket for frontend assets",
		});
	}
}
