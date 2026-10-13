import * as cdk from "aws-cdk-lib";
import type * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as iam from "aws-cdk-lib/aws-iam";
import type { Construct } from "constructs";

export interface CicdStackProps extends cdk.StackProps {
	/**
	 * Prefix of the GitHub OIDC `sub` claim for this repository, used to scope the
	 * trust policy. The repository uses immutable subject claims, which embed the
	 * numeric owner and repository IDs ("repo:<owner>@<id>/<repo>@<id>") so a
	 * deleted-and-recreated repository with the same name cannot assume the role.
	 * Check the current value with:
	 *   gh api repos/<owner>/<repo>/actions/oidc/customization/sub
	 * @default "repo:nunogmesquita@120526748/adcca@1306470162"
	 */
	githubSubjectPrefix?: string;

	/** The SPA distribution the deploy invalidates. */
	distribution: cloudfront.IDistribution;
}

/**
 * CI/CD stack: a GitHub Actions OIDC provider and a deploy role that GitHub
 * workflows assume (no long-lived AWS keys). The role is trust-scoped to this
 * repository and to the main branch / workflow_dispatch runs, and can perform
 * the actions the deploy workflow needs:
 *   - assume the CDK bootstrap roles to run `cdk deploy`, and read stack outputs
 *   - push backend images to ECR
 *   - write the backend image-tag SSM parameter and trigger the EC2 refresh
 *   - snapshot the database before the refresh (and prune old pre-deploy snapshots)
 *   - sync the frontend bucket and invalidate CloudFront
 */
export class CicdStack extends cdk.Stack {
	public readonly deployRole: iam.Role;

	constructor(scope: Construct, id: string, props: CicdStackProps) {
		super(scope, id, props);

		const subjectPrefix = props.githubSubjectPrefix ?? "repo:nunogmesquita@120526748/adcca@1306470162";

		const provider = new iam.OpenIdConnectProvider(this, "GitHubOidcProvider", {
			url: "https://token.actions.githubusercontent.com",
			clientIds: ["sts.amazonaws.com"],
		});

		// Trust only this repo's main branch and pull_request events. PRs run the
		// read-only `cdk diff` job; main / workflow_dispatch run the deploy.
		const principal = new iam.OpenIdConnectPrincipal(provider).withConditions({
			StringEquals: {
				"token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
			},
			StringLike: {
				"token.actions.githubusercontent.com:sub": [
					`${subjectPrefix}:ref:refs/heads/main`,
					`${subjectPrefix}:pull_request`,
				],
			},
		});

		this.deployRole = new iam.Role(this, "GitHubDeployRole", {
			roleName: "adcca-github-deploy",
			assumedBy: principal,
			maxSessionDuration: cdk.Duration.hours(1),
			description: "Assumed by GitHub Actions to deploy ADCCA (CDK, ECR, S3, CloudFront, SSM)",
		});

		// Assume the CDK bootstrap roles to run `cdk deploy` / `cdk diff`.
		this.deployRole.addToPolicy(
			new iam.PolicyStatement({
				sid: "AssumeCdkBootstrapRoles",
				actions: ["sts:AssumeRole"],
				resources: [`arn:aws:iam::${this.account}:role/cdk-*`],
			}),
		);

		// Read stack outputs (ECR URI, instance id, bucket, ...) after `cdk deploy`. The
		// deploy itself runs through the CDK bootstrap roles, but the workflow's own
		// `aws cloudformation describe-stacks` calls use this role directly.
		this.deployRole.addToPolicy(
			new iam.PolicyStatement({
				sid: "ReadStackOutputs",
				actions: ["cloudformation:DescribeStacks"],
				resources: [`arn:aws:cloudformation:${this.region}:${this.account}:stack/Adcca*/*`],
			}),
		);

		// Push/pull backend images to ECR (auth token is account-wide).
		this.deployRole.addToPolicy(
			new iam.PolicyStatement({
				sid: "EcrAuth",
				actions: ["ecr:GetAuthorizationToken"],
				resources: ["*"],
			}),
		);
		this.deployRole.addToPolicy(
			new iam.PolicyStatement({
				sid: "EcrPushPull",
				actions: [
					"ecr:BatchCheckLayerAvailability",
					"ecr:GetDownloadUrlForLayer",
					"ecr:BatchGetImage",
					"ecr:InitiateLayerUpload",
					"ecr:UploadLayerPart",
					"ecr:CompleteLayerUpload",
					"ecr:PutImage",
					// Lets a re-run reuse the commit's image instead of failing on the immutable tag.
					"ecr:DescribeImages",
				],
				// The backend repository's generated name (BackendStack's BackendRepo).
				resources: [`arn:aws:ecr:${this.region}:${this.account}:repository/adccabackend-backendrepo*`],
			}),
		);

		// Write the backend image tag and trigger the EC2 container refresh.
		this.deployRole.addToPolicy(
			new iam.PolicyStatement({
				sid: "BackendImageTagParam",
				actions: ["ssm:PutParameter", "ssm:GetParameter"],
				resources: [`arn:aws:ssm:${this.region}:${this.account}:parameter/adcca/backend/image-tag`],
			}),
		);
		this.deployRole.addToPolicy(
			new iam.PolicyStatement({
				sid: "SendCommandRefresh",
				actions: ["ssm:SendCommand"],
				// SendCommand authorizes the target instance and the document separately. The
				// instance id changes when it is replaced, so match the backend instance's Name tag.
				resources: [`arn:aws:ec2:${this.region}:${this.account}:instance/*`],
				conditions: { StringEquals: { "ssm:resourceTag/Name": "adcca-backend" } },
			}),
		);
		this.deployRole.addToPolicy(
			new iam.PolicyStatement({
				sid: "SendCommandDocument",
				actions: ["ssm:SendCommand"],
				resources: [`arn:aws:ssm:${this.region}::document/AWS-RunShellScript`],
			}),
		);
		// Reading the command's status and output. These actions do not support
		// resource-level permissions, so scoping them to the instance and document ARNs
		// (as SendCommand is) denies them outright. They only read command results.
		this.deployRole.addToPolicy(
			new iam.PolicyStatement({
				sid: "ReadCommandResults",
				actions: ["ssm:GetCommandInvocation", "ssm:ListCommandInvocations"],
				resources: ["*"],
			}),
		);

		// Snapshot the database before the backend refresh (Flyway migrates on start),
		// and prune old pre-deploy snapshots. Delete is limited to the workflow's own
		// `adcca-predeploy-*` snapshots so manual restore points can never be removed.
		this.deployRole.addToPolicy(
			new iam.PolicyStatement({
				sid: "PreDeploySnapshotCreate",
				actions: ["rds:CreateDBSnapshot"],
				resources: [
					// The generated instance name keeps this prefix across replacements.
					`arn:aws:rds:${this.region}:${this.account}:db:adccadatabase-postgresinstance*`,
					`arn:aws:rds:${this.region}:${this.account}:snapshot:adcca-predeploy-*`,
				],
			}),
		);
		this.deployRole.addToPolicy(
			new iam.PolicyStatement({
				sid: "PreDeploySnapshotDelete",
				actions: ["rds:DeleteDBSnapshot"],
				resources: [`arn:aws:rds:${this.region}:${this.account}:snapshot:adcca-predeploy-*`],
			}),
		);
		this.deployRole.addToPolicy(
			new iam.PolicyStatement({
				sid: "PreDeploySnapshotDescribe",
				actions: ["rds:DescribeDBSnapshots"],
				resources: ["*"],
			}),
		);

		// Deploy the frontend: sync the bucket and invalidate CloudFront.
		this.deployRole.addToPolicy(
			new iam.PolicyStatement({
				sid: "FrontendBucketSync",
				actions: ["s3:ListBucket", "s3:GetObject", "s3:PutObject", "s3:DeleteObject"],
				resources: [`arn:aws:s3:::adcca-frontend-${this.account}`, `arn:aws:s3:::adcca-frontend-${this.account}/*`],
			}),
		);
		this.deployRole.addToPolicy(
			new iam.PolicyStatement({
				sid: "CloudFrontInvalidate",
				actions: ["cloudfront:CreateInvalidation", "cloudfront:GetInvalidation"],
				resources: [`arn:aws:cloudfront::${this.account}:distribution/${props.distribution.distributionId}`],
			}),
		);

		new cdk.CfnOutput(this, "DeployRoleArn", {
			value: this.deployRole.roleArn,
			description: "IAM role ARN for GitHub Actions to assume via OIDC",
		});
	}
}
