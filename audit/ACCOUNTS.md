# Regular C2 accounts

[Production](https://c2-characters.vercel.app) · [Vercel project](https://vercel.com/c2-4a28/c2-characters) · [Deployment](https://vercel.com/c2-4a28/c2-characters/EVpKY4hujpSAK3r3aZhU613Co1zT)

Sign-in is required. Choose Google, use your Whiteboard username and password, or register a new shared account. Sign-out returns to the login page. Verified sign-out, signed-out refresh, Google login and signed-in refresh on Vercel. After signing in, open Account again to copy guest characters. Copying skips matching IDs. Guest data stays in the browser it came from. Localhost and the hosted site have separate browser storage. To migrate from localhost, sign in there, copy the local characters, wait for Saved, then sign in on the hosted site. Reload an already open sheet on another device to see newer data.

Signed-in rosters autosave to Neon. When another device has saved first, the app refuses the stale revision. Download your roster before reloading. The browser warns on exit with pending changes. An unavailable account service at startup shows a retry option. Existing browser characters remain available to copy after login.

## Operations

The regular app shares Whiteboard's wb_users credentials. Character rosters, sessions and rate limits live in separate c2_rosters, c2_sessions and c2_limits tables. No existing Whiteboard sheets were migrated. The shared account is identified by its ID. Each whole-roster write compares a revision. Keep images small because the hosted function has a request and response size limit.

Use Node 24. Local development uses npm run dev at http://localhost:3000. The server reads ~/.c2/regular.env and process environment variables. Production uses the Vercel secret C2_DATABASE_URL. Never put it in frontend variables or a committed file. For local serving of the compiled app run npm run build then npm start. Opening a downloaded file directly shows a link to the hosted login page. The production deployment used only the current regular app sources, configuration and package files, excluding the separate Whiteboard project, test files, documents and audit artifacts.

Google sign-in uses the C2 Characters Web OAuth client in c2-project. The public GOOGLE_CLIENT_ID is configured in Vercel production and ~/.c2/regular.env. Authorized JavaScript origins are https://c2-characters.vercel.app and http://localhost:3000. Production uses the same-tab Google redirect to https://c2-characters.vercel.app/api/account. Local development uses the popup flow. No client secret is required. Verified live Google sign-in and session persistence after reload on the production domain. Guest characters were left in place. Google identities use their own roster keyed by verified subject. They do not automatically merge with Whiteboard usernames. Production tests covered eight-character registration, password login, saves, reload, sign-out, the Google challenge and rejection of an invalid Google credential. Tests with a simulated verifier cover the Google session boundary, nonce and rejection cases.

## Verification

- [Unit results](unit-account.txt) and [browser results](regression-account.txt) cover 56 unit tests and 60 Chrome scenarios, including 13 novice character builds. The account tests use isolated PGlite and the compiled app.
- [Build](build-account.txt) and type check passed. The existing bundle-size warning remains.
- Live verification on the production domain passed registration, guest copy, editing, sign-out,  login in a separate browser context, and persistence after reload. Temporary test records were removed.
- Reproduce offline account fixtures after building with npx playwright test tests/accounts.spec.mjs --workers=1.
