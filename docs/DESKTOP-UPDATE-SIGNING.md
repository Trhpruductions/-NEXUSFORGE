# Signing desktop updates

The desktop app installs an update only when `desktop-update.json` is signed with our key. Until the key is set up, the
app refuses every update and packaging a new version fails on purpose. The owner does these steps.

## Once: create the key

1. From the repository root, run (pick a folder outside the repository):

       node scripts/desktop-update-signing/generate-key.mjs D:\keys\nexusforge-update-key.pem

2. Store the private key file offline (for example a USB stick kept safe) and keep a second backup copy. Never put it
   in the repository, on the web server, or in chat or email. The file is not password protected.
3. Paste the printed public key into `apps/desktop/lib/update-signing-key.js`, as a string in place of `null`.

## Every release: sign the manifest

Sign the exact file that will be served, after all other scripts have finished writing it (the release scripts rewrite
the manifest, which removes or breaks the signature):

    node scripts/desktop-update-signing/sign-manifest.mjs apps\web\public\desktop-update.json D:\keys\nexusforge-update-key.pem

The packaged app reads `https://nfgcord.com/desktop-update.json`. If you publish a deploy bundle, sign the
`desktop-update.json` inside the bundle too. Changing any value afterwards means signing again. Spacing and key order
do not matter. To check a signed file:

    node scripts/desktop-update-signing/verify-manifest.mjs apps\web\public\desktop-update.json

The deploy and gh-pages publish scripts run this check and stop if it fails. Until the key is set up it only warns.

## Signatures expire

Every signature has an end date (`expires`), so an old manifest cannot be served again forever. The default is 90 days;
add `--days 180` to change it (365 at most). **Sign the live manifest again before that date, even with no new release**,
and put a reminder in your calendar. The signing tool prints the date.

If it lapses, installed copies with the key skip updates (nothing breaks, the app keeps working) until you sign the
manifest again and publish it. They pick it up at their next check.

## If the key is lost or stolen

- Lost: installed copies can no longer accept updates, because they only trust the old key. Create a new key, build a
  new version, and ask users to download and install it by hand from the website.
- Stolen: do the same at once, and check the web server for manifests or installers you did not publish.

## Users on 1.0.17 and older

They ignore the signature and keep updating as before. Signature checks start with the first version built with a key.
