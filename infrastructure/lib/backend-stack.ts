import * as cdk from "aws-cdk-lib";
import * as apprunner from "aws-cdk-lib/aws-apprunner";
import * as cognito from "aws-cdk-lib/aws-cognito";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as ecr from "aws-cdk-lib/aws-ecr";
import * as iam from "aws-cdk-lib/aws-iam";
import type * as rds from "aws-cdk-lib/aws-rds";
import type { Construct } from "constructs";

export interface BackendStackProps extends cdk.StackProps {
	vpc: ec2.Vpc;
	dbInstance: rds.DatabaseInstance;
	dbSecurityGroup: ec2.SecurityGroup;
	userPool: cognito.UserPool;
}

export class BackendStack extends cdk.Stack {
	constructor(scope: Construct, id: string, props: BackendStackProps) {
		super(scope, id, props);

		// ECR repository for backend images
		const repository = new ecr.Repository(this, "BackendRepo", {
			repositoryName: "adcca-backend",
			removalPolicy: cdk.RemovalPolicy.RETAIN,
			lifecycleRules: [
				{
					maxImageCount: 5,
					description: "Keep last 5 images",
				},
			],
		});

		// VPC Connector for App Runner to reach RDS in private subnets
		const vpcConnector = new apprunner.CfnVpcConnector(this, "VpcConnector", {
			vpcConnectorName: "adcca-vpc-connector",
			subnets: props.vpc.selectSubnets({
				subnetType: ec2.SubnetType.PRIVATE_ISOLATED,
			}).subnetIds,
			securityGroups: [props.dbSecurityGroup.securityGroupId],
		});

		// Allow App Runner (via VPC connector) to reach the database
		props.dbSecurityGroup.addIngressRule(
			props.dbSecurityGroup,
			ec2.Port.tcp(5432),
			"Allow App Runner to connect to PostgreSQL",
		);

		// IAM role for App Runner to pull images from ECR
		const accessRole = new iam.Role(this, "AppRunnerAccessRole", {
			roleName: "adcca-apprunner-access",
			assumedBy: new iam.ServicePrincipal("build.apprunner.amazonaws.com"),
		});
		repository.grantPull(accessRole);

		// IAM role for the App Runner instance (to read secrets)
		const instanceRole = new iam.Role(this, "AppRunnerInstanceRole", {
			roleName: "adcca-apprunner-instance",
			assumedBy: new iam.ServicePrincipal("tasks.apprunner.amazonaws.com"),
		});
		// biome-ignore lint/style/noNonNullAssertion: secret is always defined when using fromGeneratedSecret
		props.dbInstance.secret!.grantRead(instanceRole);

		// Allow App Runner to manage Cognito users (create parent accounts)
		instanceRole.addToPolicy(
			new iam.PolicyStatement({
				actions: ["cognito-idp:AdminCreateUser", "cognito-idp:AdminAddUserToGroup", "cognito-idp:AdminGetUser"],
				resources: [props.userPool.userPoolArn],
			}),
		);

		// App Runner service
		const service = new apprunner.CfnService(this, "BackendService", {
			serviceName: "adcca-backend",
			sourceConfiguration: {
				authenticationConfiguration: {
					accessRoleArn: accessRole.roleArn,
				},
				imageRepository: {
					imageIdentifier: `${repository.repositoryUri}:latest`,
					imageRepositoryType: "ECR",
					imageConfiguration: {
						port: "8080",
						runtimeEnvironmentVariables: [
							{ name: "SPRING_PROFILES_ACTIVE", value: "prod" },
							{
								name: "DB_URL",
								value: `jdbc:postgresql://${props.dbInstance.dbInstanceEndpointAddress}:${props.dbInstance.dbInstanceEndpointPort}/adcca`,
							},
							{
								name: "COGNITO_USER_POOL_ID",
								value: props.userPool.userPoolId,
							},
							{
								name: "COGNITO_REGION",
								value: this.region,
							},
						],
						runtimeEnvironmentSecrets: [
							// biome-ignore lint/style/noNonNullAssertion: secret is always defined when using fromGeneratedSecret
							{ name: "DB_USERNAME", value: `${props.dbInstance.secret!.secretArn}:username::` },
							// biome-ignore lint/style/noNonNullAssertion: secret is always defined when using fromGeneratedSecret
							{ name: "DB_PASSWORD", value: `${props.dbInstance.secret!.secretArn}:password::` },
						],
					},
				},
			},
			instanceConfiguration: {
				cpu: "0.25 vCPU",
				memory: "0.5 GB",
				instanceRoleArn: instanceRole.roleArn,
			},
			networkConfiguration: {
				egressConfiguration: {
					egressType: "VPC",
					vpcConnectorArn: vpcConnector.attrVpcConnectorArn,
				},
			},
			healthCheckConfiguration: {
				protocol: "HTTP",
				path: "/actuator/health",
				interval: 10,
				timeout: 5,
				healthyThreshold: 1,
				unhealthyThreshold: 3,
			},
		});

		service.addDependency(vpcConnector);

		// Outputs
		new cdk.CfnOutput(this, "EcrRepositoryUri", {
			value: repository.repositoryUri,
			description: "ECR repository URI for pushing backend images",
		});

		new cdk.CfnOutput(this, "ServiceUrl", {
			value: `https://${service.attrServiceUrl}`,
			description: "App Runner service URL",
		});
	}
}
