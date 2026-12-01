// Report names only. Never print credentials or their values.
const required = ['MAC_CSC_LINK', 'MAC_CSC_KEY_PASSWORD', 'APPLE_ID', 'APPLE_APP_SPECIFIC_PASSWORD', 'APPLE_TEAM_ID']
const missing = required.filter(name => !process.env[name]?.trim())
if (missing.length) {
  console.error(`Signed macOS release blocked. Missing Actions secrets: ${missing.join(', ')}`)
  console.error('Add them in repository Actions secrets, or authorize organization secrets for this repository. See docs/SIGNING.md. Unsigned publication is intentionally disabled.')
  process.exitCode = 1
} else {
  console.log('All required macOS credential variables are present. The macOS job will validate the certificate and notarization with Apple.')
}
