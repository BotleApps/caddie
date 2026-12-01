# Signing & notarizing releases

The release workflow requires **Developer ID signing and Apple notarization for macOS**. Missing credentials stop the preflight; it will not silently publish an unsigned DMG. Windows signing remains optional. Local development builds can still be unsigned/ad-hoc signed and must not be advertised as trusted public downloads.

## Release sequence with protected main

1. Merge the release-preparation PR through the normal review process. Do not bypass branch protection.
2. Configure the five macOS Actions secrets below. Organization secrets must explicitly allow this repository.
3. Run **Actions → Release → Run workflow** on the merged `main`, using `platforms=mac` and `publish=false`. This builds and verifies both architectures without creating a GitHub Release. A branch can also be used for diagnostics before merging.
4. Inspect the successful run's `installers-mac` artifact and `mac-verification.txt`. The app and each DMG must have Developer ID signatures from your Team ID, accepted Gatekeeper assessments and valid stapled tickets.
5. Only after that succeeds, create and push a new tag matching `package.json`, for example `v0.2.1`. Do not move/reuse `v0.2.0`.
6. The tag builds all platforms and publishes only after the requested builds pass. Installers are uploaded to a draft before it is made public. Manual publication also requires the matching tag; a branch cannot publish.

The first run is **not supposed to fail**. Failures indicate unmet prerequisites or a build problem. GitHub billing/spending restrictions can prevent any runner from starting and cannot be fixed by changing application code. Resolve those in organization billing/Actions settings before rerunning.

These steps require **your** Apple Developer and/or Windows signing accounts. They can't be automated for you: the certificates are tied to a private key that must be generated under your account, and every page needs your authenticated login.

---

## macOS (Apple Developer account required — ~15 minutes)

You need a paid Apple Developer account ($99/yr). You will produce three things: a **Developer ID Application certificate** (as a base64 `.p12`), an **app-specific password**, and your **Team ID**.

### 1. Create the Developer ID Application certificate

1. On your Mac, open **Keychain Access → Certificate Assistant → Request a Certificate From a Certificate Authority**.
   - Enter your email, leave CA email blank, choose **Saved to disk**. This makes a `CertificateSigningRequest.certSigningRequest` (the private key stays in your keychain — this is the point).
2. Go to <https://developer.apple.com/account/resources/certificates/list>, click **+**, choose **Developer ID Application**, upload the request from step 1, and download the resulting `.cer`.
3. Double-click the `.cer` to add it to Keychain Access. In **My Certificates**, find "Developer ID Application: <your name> (TEAMID)", right-click → **Export** → save as a `.p12`. Set an export password — remember it.
4. Turn the `.p12` into base64 for the GitHub secret:
   ```bash
   base64 -i Certificates.p12 | pbcopy   # now on your clipboard
   ```

### 2. Create an app-specific password

1. Go to <https://account.apple.com> → **Sign-In and Security → App-Specific Passwords**.
2. Generate one (label it "wayfinder-notarize") and copy it.

### 3. Find your Team ID

At <https://developer.apple.com/account> under **Membership details** — a 10-character string like `A1B2C3D4E5`.

### 4. Add the macOS repository secrets

In GitHub: **Settings → Secrets and variables → Actions → New repository secret**. Add:

| Secret name | Value |
| --- | --- |
| `MAC_CSC_LINK` | the base64 string from step 1.4 |
| `MAC_CSC_KEY_PASSWORD` | the `.p12` export password from step 1.3 |
| `APPLE_ID` | your Apple ID email |
| `APPLE_APP_SPECIFIC_PASSWORD` | the password from step 2 |
| `APPLE_TEAM_ID` | the Team ID from step 3 |

The preflight checks presence, not validity. The macOS job forces signing, notarizes/staples the app with electron-builder, explicitly signs and notarizes/staples each DMG, and verifies signatures, Team ID and Gatekeeper before uploading artifacts. Notarization can take several minutes.

> **App ID note:** the bundle identifier is `com.caddie.app` (`package.json` → `build.appId`). Developer ID notarization does not require a separately registered explicit App ID.

---

## Windows (optional — code-signing certificate required)

Windows signing needs a certificate from a CA (e.g. DigiCert, Sectigo). OV certificates are cheaper but still show SmartScreen until reputation builds; EV certificates clear SmartScreen immediately but cost more and may require a hardware token (which can't live in CI).

If you have a software (`.pfx`) certificate:

1. Base64-encode it: `base64 -i cert.pfx | pbcopy`.
2. Add repository secrets:

| Secret name | Value |
| --- | --- |
| `WIN_CSC_LINK` | the base64 of your `.pfx` |
| `WIN_CSC_KEY_PASSWORD` | the `.pfx` password |

The workflow picks these up automatically.

> Without a Windows certificate, the `.exe` is unsigned and users click **More info → Run anyway** on first launch. That's a reasonable starting point for an open-source app.

---

## Verifying a signed build

- **macOS:** download the released `.dmg`, mount it, and run
  `spctl -a -vvv /Volumes/Caddie/Caddie.app` — it should say `accepted` and `source=Notarized Developer ID`.
- **Windows:** right-click the `.exe` → **Properties → Digital Signatures** should list your certificate.

## Local signed builds (optional)

The same env vars work locally if you ever want to sign without CI:

```bash
export CSC_LINK=$(base64 -i Certificates.p12)
export CSC_KEY_PASSWORD='...'
export APPLE_ID='...' APPLE_APP_SPECIFIC_PASSWORD='...' APPLE_TEAM_ID='...'
npm run dist -- --config.mac.forceCodeSigning=true --config.mac.notarize=true --config.dmg.sign=true
```

Leave them unset for a quick unsigned local build (`npm run dist`).

The installed electron-builder version accepts `mac.notarize` as a boolean. The older `--config.mac.notarize.teamId=...` option is invalid for this version; provide the Team ID through `APPLE_TEAM_ID` instead. The local command notarizes the app; the release workflow separately notarizes/staples the DMG containers as well.

## If Apple reports an invalid Developer ID signature

Check the certificate type, not just whether signing ran. The first credential-enabled diagnostic selected an **Apple Distribution** identity and Apple rejected the archive. Apple Distribution is not the certificate for outside-App-Store DMG distribution.

Create/install **Developer ID Application** in Apple's developer certificate portal. In Keychain Access → My Certificates, export that exact certificate with its matching private key as a new P12. Replace `MAC_CSC_LINK` with the new file's Base64 contents and replace `MAC_CSC_KEY_PASSWORD` if the export password changed. The three Apple account secrets can remain unchanged if they refer to the same team/account.

The macOS job now inspects the P12's public leaf certificate before dependency installation: it requires the Developer ID Application subject and the matching Team ID. This catches the wrong type early; it does not substitute for Apple's trust/notarization checks. Do not revoke an existing Apple Distribution certificate merely to fix this—other apps may use it.

Never paste private keys, export passwords or Apple passwords into chat, commit them, or include them in logs. Add them directly in GitHub's Actions secret settings. Merely changing a version/tag or rerunning a job cannot manufacture a Developer ID certificate.
