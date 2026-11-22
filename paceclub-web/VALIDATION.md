# Validation

## Completed in this workspace

- Existing web tests and new DOM interaction tests: **28 passing**.
- Clean dependency installation from the supplied lockfile (`npm ci`).
- TypeScript type checking.
- Next.js production build.
- Development preview HTTP smoke check: 200; expected dashboard heading and one main landmark.
- Compiled styles include the shared sidebar, toast styles, local DM Sans font and responsive Tailwind utilities.
- Production server smoke check: `/api/health` returns 200.
- Production preview guard: `/design-preview` returns 404 even with the preview flag enabled.

The six new DOM tests cover:

1. Hover expansion/collapse without replacing navigation links.
2. Pin persistence across remounts and pointer exit.
3. Keyboard focus expansion, remaining open while focused, and Escape returning focus.
4. Mobile drawer open/close state and focus restoration.
5. Conversation switching clears the previous draft and resets history pagination.
6. Failed actions retain an inline error, emit no success notification, and recover on a successful retry.

## Limits

DOM tests use JSDOM with mocked database data and Next.js navigation. The dialog test models open/close events; it does not validate native browser focus trapping, animation geometry, or touch behavior.

An actual Chromium visual run was attempted but blocked by the execution environment (`socket() failed: Operation not permitted`). No screenshot comparison, browser accessibility audit, or full browser end-to-end test was completed. The successful HTTP preview checks verify rendering and assets, not visual appearance.

Live Supabase sign-in, OAuth redirect, photo upload, purchases, challenge joins and real-time messaging were not exercised with a real account. They continue to use the existing integrations and require your normal `.env.local` and database setup.

## Check locally before merging

- Desktop: hover/unhover, pin/unpin, reload with the pin preference, Tab through the sidebar and press Escape.
- Phone width: open/close the menu, navigate to a page, and check that the drawer and content scroll correctly.
- Sign in, open Activities and Profile, and confirm the shared sidebar remains available.
- Save a display name and verify the toast and updated profile; trigger a failed save and verify a persistent error.
- Switch chats after typing a draft and after opening an older history page.
- Inspect long names, empty activity history, pending activities and a populated dashboard.
- Confirm the existing mobile app still uploads activities and that those records appear on the web.
