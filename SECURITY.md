# Security Policy

**BitsFlow by Grawity** is built around client-side browser processing so
supported documents, images, code, and files stay on the user's device.

## Architecture & Protections

- **Local Execution**: Core PDF, image, developer, text, archive, and Web Crypto
  operations execute directly inside the browser without backend file uploads.
- **Content Security Policy**: Defined in `index.html`, restricting scripts,
  workers, and connections to `'self'`.
- **Safe Archive Handling**: ZIP extraction validates archive paths against
  path traversal (Zip Slip) and enforces expansion entry limits.
- **Honest Tool Boundaries**: Security utilities disclose limitations explicitly
  (e.g., JWT decoding does not verify signatures; automated text redaction should
  be manually verified; AES-256-GCM files cannot be recovered if passphrases
  are lost).

## Reporting a Vulnerability

**Please do not open a public GitHub issue for active security vulnerabilities.**

Instead, report security concerns privately via the official contact channels at
https://bitsflow.in/contact or through GitHub Private Vulnerability Reporting on
https://github.com/siddiqui-saifullah/bitsflow/security.

Include:
- Steps to reproduce or minimal test case
- Affected tool or route (`/tools/...`)
- Expected vs. actual security impact

We will acknowledge receipt and work to investigate and resolve verified issues
promptly.
