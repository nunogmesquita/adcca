import * as cdk from "aws-cdk-lib";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as origins from "aws-cdk-lib/aws-cloudfront-origins";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as ssm from "aws-cdk-lib/aws-ssm";
import type { Construct } from "constructs";
import { documentsBucketName, GALLERY_PREFIX } from "./storage-stack.ts";

export interface FrontendStackProps extends cdk.StackProps {
	/** API origin the SPA calls (cdk.json `apiUrl`); allowed by the Content-Security-Policy. */
	apiUrl: string;
}

export class FrontendStack extends cdk.Stack {
	public readonly distribution: cloudfront.Distribution;

	constructor(scope: Construct, id: string, props: FrontendStackProps) {
		super(scope, id, props);

		// S3 bucket for static frontend files
		const bucket = new s3.Bucket(this, "FrontendBucket", {
			bucketName: `adcca-frontend-${this.account}`,
			blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
			// Deny plain-HTTP access, as on the documents bucket.
			enforceSSL: true,
			removalPolicy: cdk.RemovalPolicy.DESTROY,
			autoDeleteObjects: true,
		});

		// Browser security headers for the SPA (it holds Cognito tokens).
		// The CSP ships in Report-Only mode: browsers block nothing and post each violation to the
		// backend, which logs it as a CSP_VIOLATION WARN line (in the daily WARN digest). Once a week
		// of normal use shows none, switch it to `contentSecurityPolicy` under securityHeadersBehavior.
		const cspReportUrl = `${props.apiUrl}/api/v1/csp-reports`;
		const contentSecurityPolicy = [
			"default-src 'self'",
			"script-src 'self'",
			// React style props and Google Fonts' CSS
			"style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
			"font-src 'self' https://fonts.gstatic.com",
			// Presigned S3 URLs (photos, news images) and generated blobs (PDFs)
			`img-src 'self' data: blob: https://*.s3.${this.region}.amazonaws.com`,
			// Gallery videos come from this origin (/galeria-media/*), or presigned S3 before the key is set
			`media-src 'self' blob: https://*.s3.${this.region}.amazonaws.com`,
			`connect-src 'self' ${props.apiUrl} https://cognito-idp.${this.region}.amazonaws.com https://*.s3.${this.region}.amazonaws.com https://fonts.googleapis.com https://fonts.gstatic.com`,
			// The Contactos page embeds Google Maps; the ofício editor previews its PDF from a blob
			"frame-src https://www.google.com https://maps.google.com blob:",
			"object-src 'none'",
			"base-uri 'self'",
			"form-action 'self'",
			"frame-ancestors 'none'",
			// report-uri for browsers without the Reporting API; those with it use report-to.
			`report-uri ${cspReportUrl}`,
			"report-to csp",
		].join("; ");
		const securityHeaders = new cloudfront.ResponseHeadersPolicy(this, "SecurityHeaders", {
			comment: "ADCCA SPA security headers",
			securityHeadersBehavior: {
				strictTransportSecurity: {
					accessControlMaxAge: cdk.Duration.days(365),
					includeSubdomains: false,
					override: true,
				},
				contentTypeOptions: { override: true },
				frameOptions: { frameOption: cloudfront.HeadersFrameOption.DENY, override: true },
				referrerPolicy: {
					referrerPolicy: cloudfront.HeadersReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN,
					override: true,
				},
			},
			customHeadersBehavior: {
				customHeaders: [
					{ header: "Content-Security-Policy-Report-Only", value: contentSecurityPolicy, override: true },
					{ header: "Reporting-Endpoints", value: `csp="${cspReportUrl}"`, override: true },
					// Features the site never uses stay off for it and anything it embeds. Clipboard, share
					// and fullscreen (copy addresses, share a PDF, the live game) are left at their default.
					{
						header: "Permissions-Policy",
						value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
						override: true,
					},
				],
			},
		});

		// Client-side routes (/admin/atletas/<id>, /inscricoes, ...) have no object in the
		// bucket, so they are served index.html. Only paths whose last segment has no file
		// extension are rewritten (route parameters are UUIDs, never dotted). A missing asset
		// such as an old /assets/*.js chunk then fails as an error, instead of the former
		// blanket 403/404 -> 200 index.html, which handed the browser HTML for a script.
		const spaRewrite = new cloudfront.Function(this, "SpaRewrite", {
			runtime: cloudfront.FunctionRuntime.JS_2_0,
			comment: "Serve index.html for extension-less SPA routes",
			code: cloudfront.FunctionCode.fromInline(`
function handler(event) {
	var request = event.request;
	var lastSegment = request.uri.substring(request.uri.lastIndexOf("/") + 1);
	if (lastSegment.indexOf(".") === -1) {
		request.uri = "/index.html";
	}
	return request;
}`),
		});

		// The team gallery: photos and videos under galeria-media/ in the documents bucket, served
		// here so parents' viewing falls in CloudFront's free tier rather than S3 transfer. Every
		// link must carry a signature from the backend (key in adcca/app-secrets); the public half
		// is read from SSM /adcca/gallery/cloudfront-public-key (docs/runbook-team-gallery.md).
		// By name, not a cross-stack reference: an export would pin the storage stack to this one.
		const documentsBucket = s3.Bucket.fromBucketName(this, "DocumentsBucket", documentsBucketName(this.account));
		const galleryKey = new cloudfront.PublicKey(this, "GalleryMediaKey", {
			comment: "Verifies the backend's signed team gallery links",
			encodedKey: ssm.StringParameter.valueForStringParameter(this, "/adcca/gallery/cloudfront-public-key"),
		});
		const galleryKeyGroup = new cloudfront.KeyGroup(this, "GalleryMediaKeyGroup", {
			comment: "Team gallery links",
			items: [galleryKey],
		});

		// CloudFront distribution
		const distribution = new cloudfront.Distribution(this, "Distribution", {
			defaultBehavior: {
				origin: origins.S3BucketOrigin.withOriginAccessControl(bucket),
				viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
				cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
				responseHeadersPolicy: securityHeaders,
				functionAssociations: [{ function: spaRewrite, eventType: cloudfront.FunctionEventType.VIEWER_REQUEST }],
			},
			additionalBehaviors: {
				[`${GALLERY_PREFIX}/*`]: {
					// The bucket policy (storage stack) lets this account's distributions read the prefix.
					origin: origins.S3BucketOrigin.withOriginAccessControl(documentsBucket),
					viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
					// The signature sits in the query string, which this policy leaves out of the cache key,
					// so every parent's link to a file hits the same cached copy.
					cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
					responseHeadersPolicy: securityHeaders,
					trustedKeyGroups: [galleryKeyGroup],
				},
			},
			defaultRootObject: "index.html",
			// Visitors are in Portugal: North America and Europe edges are enough, at the lowest price.
			priceClass: cloudfront.PriceClass.PRICE_CLASS_100,
			// A missing file (OAC makes S3 answer 403) is a 404 with the site's own "Fora de jogo"
			// page, not S3's AccessDenied XML naming the bucket. The status stays 404, so a stale
			// /assets chunk still fails as an error rather than loading HTML as a script.
			errorResponses: [
				{
					httpStatus: 403,
					responseHttpStatus: 404,
					responsePagePath: "/index.html",
					ttl: cdk.Duration.minutes(1),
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

		// The storage stack's bucket policy grants the gallery read instead (see its GalleryThroughCloudFront).
		cdk.Annotations.of(distribution).acknowledgeWarning(
			"@aws-cdk/aws-cloudfront-origins:updateImportedBucketPolicyOac",
			"Granted by the storage stack's GalleryThroughCloudFront statement",
		);

		this.distribution = distribution;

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
