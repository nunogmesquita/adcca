# Team gallery: CloudFront signing key

Gallery photos and videos live under `galeria-media/` in the documents bucket. Parents load them
through the site's CloudFront (`/galeria-media/*`), and each link carries a signature made by the backend.
CloudFront checks it with a public key, and the backend signs with the matching private key.

## One-time setup (before the first deploy of AdccaFrontend with the gallery)

1. Generate an RSA key pair. Keep the private key out of the repo:

   ```bash
   openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out gallery-private.pem
   openssl rsa -in gallery-private.pem -pubout -out gallery-public.pem
   ```

2. Put the public key in SSM, where `AdccaFrontend` reads it at deploy time:

   ```bash
   aws ssm put-parameter --name /adcca/gallery/cloudfront-public-key --type String \
     --value "$(cat gallery-public.pem)" --region eu-west-1
   ```

3. Deploy `AdccaStorage` (bucket policy + lifecycle rule), then `AdccaFrontend` (key group + behaviour).

4. Copy the new public key's id from CloudFront (Key management → Public keys, "Verifies the backend's
   signed team gallery links"). Add it and the private key to the `adcca/app-secrets` secret next to
   `otpJwtSecret`, keeping that field as it is:

   - `galleryKeyPairId`: the public key id (e.g. `K2ABC...`)
   - `galleryPrivateKey`: the contents of `gallery-private.pem`

5. Restart the backend container (or deploy it). It reads the secret on the first gallery request.
   Until both fields exist, it logs a warning and serves presigned S3 links instead, so the gallery
   keeps working either way.

6. Delete the local `gallery-private.pem`.

## Check

- Open an album in the parent portal. The photo URLs start with the site's origin plus
  `/galeria-media/`, and a video plays.
- The same URL without its `Expires`/`Signature`/`Key-Pair-Id` query answers 403 (shown as the
  site's 404 page).
- A direct `https://adcca-documents-<account>.s3...` URL for a gallery file answers 403.

## Rotating the key

Repeat steps 1, 2 and 3 with a new key; the key group then holds the new key. Update the secret
(step 4), restart the backend, and remove the old public key from CloudFront.
