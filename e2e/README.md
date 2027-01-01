# Browser click-through

Signs in as an owner, a teacher and a parent, opens every screen in each sidebar, and
fails on page errors, failed API calls (5xx) or "Failed to load" messages. It runs on a
desktop and a phone-sized window, and saves a screenshot of every screen in `e2e-results/`.

## Run it

1. Start the backend (SkoolHaus-BE) on port 8000 with some school data, and this app with
   `npm run dev` (port 3000).
2. Install the browser once: `npx playwright install chromium`
3. Give the logins to test (only the ones you set are tested):

   ```
   export E2E_OWNER_LOGIN=owner@example.com E2E_OWNER_PASSWORD='...' E2E_OWNER_TOTP=BASE32SECRET
   export E2E_TEACHER_LOGIN=... E2E_TEACHER_PASSWORD='...'
   export E2E_PARENT_LOGIN=... E2E_PARENT_PASSWORD='...'
   ```

   `_TOTP` is the authenticator secret, needed only when that login has two-step sign-in.
4. `npx playwright test`, then `npx playwright show-report e2e-report` for the results.

## Emulated run (no browser needed)

`e2e/emulated/run.mjs` runs the app in jsdom, an emulated browser, against a running backend:
it signs in, opens every screen and every tab in the sidebar, and reports page errors,
failed API calls, error messages and placeholder screens. It doesn't check layout or CSS.
On Settings it changes one number, saves it, checks that a value out of range is refused
under its box, and puts the number back as it was.

```
VITE_API_BASE_URL=http://localhost:8000 npx vite build --ssr e2e/emulated/entry.tsx --outDir e2e/emulated/out
E2E_WHO=owner E2E_LOGIN=... E2E_PASSWORD='...' E2E_TOTP=... node e2e/emulated/run.mjs
E2E_WHO=parent E2E_TOKEN=<access token> node e2e/emulated/run.mjs   # skips the sign-in form
```

Set `E2E_SHOW_4XX=1` to also list refused calls (403 and 404), most of which the screens handle quietly.

A role that needs an authenticator app and has none goes through the setup screen. If the
setup first asks for a code sent to the phone or email (a password-only sign-in more than 30
minutes after the invite was accepted), set `E2E_OTP_LOG` to the file the backend's console
goes to: the local fake sender prints the code there and the run reads it.

## The existing-pupil step on its own

`npm run test:existing-pupil` renders the "this looks like an existing pupil" step of an
admission in jsdom (no backend needed) and checks that it shows the match and its reasons,
that Link hands back that pupil, and that "Create anyway" needs a reason first.
