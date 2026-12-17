# Contributing to BitsFlow

Thank you for your interest in improving **BitsFlow by Grawity**! Community bug
fixes, UI polish, performance improvements, tests, and new client-side tools
are warmly welcome.

Please note that while BitsFlow's source code is open for review and
contributions, it is governed by our [Source-Available License](LICENSE)
(**no copying, cloning, or republishing your own hosted version**), and all
contributors must follow our [Code of Conduct](CODE_OF_CONDUCT.md).

## Getting Started

1. Fork `https://github.com/siddiqui-saifullah/bitsflow` strictly to develop
   and open a Pull Request back to `main`.
2. Install dependencies and run the dev server:
   ```bash
   npm install
   npm run dev
   ```
3. Make focused, clean changes on a feature or fix branch.

## Engineering & Privacy Standards

Every contribution to BitsFlow must follow these non-negotiable standards:

1. **100% Client-Side Privacy**:
   - Tools must process user documents, images, text, and inputs locally in the
     browser.
   - Never add external API uploads, third-party analytics tracking scripts, or
     network calls containing user data.
2. **Keep Private Assets & Secrets Out**:
   - Never commit `.env` files, tokens, keys, hosting credentials, or internal
     analytics/deployment secrets.
   - Keep CSP directives in `index.html` strict (`default-src 'self'`).
3. **Security Hygiene**:
   - Sanitize any rendered HTML (e.g. Markdown previews).
   - Keep archive tools protected against Zip-Slip path traversal and expansion abuse.
   - Add accurate disclosures where tools have limits (e.g. JWT decoding does
     not verify signatures; AES keys are unrecoverable if forgotten).
4. **Dark Mode & Mobile UX**:
   - Always test both **Light** and **Dark** themes; pair every light hover
     class (`hover:bg-...`) with a corresponding `dark:hover:...` class.
5. **Verification Before Opening a PR**:
   ```bash
   npm test
   npm run build
   ```
   Confirm all unit tests and TypeScript/Vite builds pass cleanly.

## Submitting a Pull Request

- Keep PRs small, single-purpose, and clearly explained.
- Include unit tests under `src/` when adding or modifying utility logic.
- By opening a Pull Request, you agree to the Contributor License Grant in
  [LICENSE](LICENSE).
