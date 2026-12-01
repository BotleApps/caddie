// Inspect only the public leaf certificate in the P12. Never print key/password data.
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

function inspectCertificate() {
  const encoded = process.env.CSC_LINK?.trim()
  const team = process.env.APPLE_TEAM_ID?.trim()
  if (!encoded || !process.env.CSC_KEY_PASSWORD || !team) {
    throw new Error('CSC_LINK, CSC_KEY_PASSWORD and APPLE_TEAM_ID are required.')
  }
  const directory = mkdtempSync(join(process.env.RUNNER_TEMP || tmpdir(), 'caddie-certificate-'))
  const file = join(directory, 'signing.p12')
  try {
    writeFileSync(file, Buffer.from(encoded, 'base64'), { mode: 0o600 })
    const args = ['pkcs12', '-in', file, '-passin', 'env:CSC_KEY_PASSWORD', '-clcerts', '-nokeys']
    let extracted = spawnSync('openssl', args, { encoding: 'utf8' })
    // OpenSSL 3 may need its legacy provider for a Keychain-exported P12.
    if (extracted.status !== 0) extracted = spawnSync('openssl', [...args, '-legacy'], { encoding: 'utf8' })
    if (extracted.status !== 0) throw new Error('Cannot read the P12. Check its Base64 value and export password.')
    const certificates = extracted.stdout.match(/-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/g) ?? []
    if (certificates.length !== 1) throw new Error('Export exactly one Developer ID Application certificate with its private key, not a collection of signing certificates.')
    const result = spawnSync('openssl', ['x509', '-noout', '-subject', '-nameopt', 'RFC2253'], { input: certificates[0], encoding: 'utf8' })
    if (result.status !== 0) throw new Error('Cannot inspect the public certificate in the P12.')
    const subject = result.stdout.trim().replace(/^subject\s*=\s*/, '')
    if (!/(?:^|,)CN=Developer ID Application:/.test(subject)) {
      throw new Error('Wrong certificate type. MAC_CSC_LINK must contain a Developer ID Application P12, not Apple Distribution, Apple Development or Developer ID Installer.')
    }
    if (!subject.split(',').includes(`OU=${team}`)) throw new Error('The certificate Team ID does not match APPLE_TEAM_ID.')
    console.log('P12 contains a Developer ID Application certificate matching APPLE_TEAM_ID. Apple trust, private-key availability and signing are validated by the subsequent build.')
  } finally {
    try { unlinkSync(file) } finally { rmdirSync(directory) }
  }
}

try {
  inspectCertificate()
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
