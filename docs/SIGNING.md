# Signing & notarizing releases

Installers built by [`.github/workflows/release.yml`](../.github/workflows/release.yml) are **unsigned by default**, which makes macOS and Windows show a warning on first launch. To ship a clean, trusted download you sign (and on macOS, notarize) them. The GitHub Actions workflow already reads the right credentials from repository secrets — your job is to create those credentials and paste them in.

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

That's it. On the next tagged release the workflow signs with your Developer ID and notarizes automatically (it only notarizes when `APPLE_TEAM_ID` is present). The first notarization can take a few minutes while Apple processes the upload.

> **App ID note:** the bundle identifier is `com.wayfinder.app` (in `package.json` → `build.appId`). Notarization does not require you to pre-register an explicit App ID for a Developer-ID-distributed app, but if you prefer, register `com.wayfinder.app` under **Identifiers** in the developer portal. Change `build.appId` first if you want a different identifier.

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
npm run dist -- --config.mac.notarize.teamId="$APPLE_TEAM_ID"
```

Leave them unset for a quick unsigned local build (`npm run dist`).
