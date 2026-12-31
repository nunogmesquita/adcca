export interface PolicyOrigins {
	/** The API the site calls. */
	api: string;
	/** Where private files are read from and uploaded to, through presigned links. */
	files: string;
	/** Amazon Cognito, which signs the staff in. */
	signIn: string;
}

/**
 * What the site's pages may load, run and talk to. CloudFront sends it in production
 * (frontend-stack.ts) and `vite preview` sends the same rules, so an end-to-end test fails when a
 * page needs something they do not allow.
 */
export function contentSecurityPolicy({ api, files, signIn }: PolicyOrigins): string {
	return [
		"default-src 'self'",
		"script-src 'self'",
		// React style props and Google Fonts' CSS
		"style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
		"font-src 'self' https://fonts.gstatic.com",
		// Photos and news images, and pictures made in the browser
		`img-src 'self' data: blob: ${files}`,
		// Gallery videos come from the site itself (/galeria-media/*), or from S3 before its key is set
		`media-src 'self' blob: ${files}`,
		`connect-src 'self' ${api} ${signIn} ${files} https://fonts.googleapis.com https://fonts.gstatic.com`,
		// The Contactos page embeds Google Maps; the ofício editor previews its PDF from a blob
		"frame-src https://www.google.com https://maps.google.com blob:",
		"object-src 'none'",
		"base-uri 'self'",
		"form-action 'self'",
		"frame-ancestors 'none'",
	].join("; ");
}
