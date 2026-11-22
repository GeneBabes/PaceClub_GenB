# PaceClub web — premium interface update

This is the web source package based on the `paceclub-web(1).zip` you supplied. It includes the existing web features, the shared premium interface, and the collapsible sidebar. It connects to your existing Supabase project.

## Install into your existing project on Windows

1. Stop the running web server with **Ctrl+C**.
2. Back up your current `paceclub-web` folder. Rename it to `paceclub-web-backup`, or move the backup outside your repository.
3. Extract this ZIP. Put its **paceclub-web** folder into your original project root:

   `C:\Users\Nasuri\Projects\PaceClub_GenB\PaceClub_GenB\paceclub-web`

4. Copy your existing **.env.local** from the backup into this new folder. The download intentionally contains only `.env.example`.
5. Run these commands in Command Prompt:

```bat
cd /d "C:\Users\Nasuri\Projects\PaceClub_GenB\PaceClub_GenB\paceclub-web"
npm ci
npm run typecheck
npm test
npm run build
npm run dev
```

Open **http://localhost:3000** and sign in normally. Use your existing Node version if it supported the previous web package; Node 24 LTS is recommended for consistency with the project.

**Use a fresh folder instead of copying over the old `app` directory.** Signed-in routes now live inside `app/(member)` so they can share a persistent layout. Copying on top would leave duplicate routes such as `app/home/page.tsx` alongside `app/(member)/home/page.tsx`.

Keep any later team changes that were not in the uploaded ZIP. Review those changes against your backup before committing. The mobile project and the existing database migrations do not need changes for this interface update.

## Sidebar controls

- Desktop: hover over the icon rail to expand it. Move away to collapse it.
- Click the sidebar control in the top bar, or **Pin sidebar open** in the sidebar, to keep it open. Click again to collapse it. The preference is saved in this browser.
- Keyboard: tab into the sidebar to reveal labels. Escape returns focus to the sidebar control. The navigation stays expanded while keyboard focus is inside it.
- Narrow screens: use the menu button. The drawer has a close button and native dialog keyboard behavior. Selecting a page closes the drawer.

## What changed

- Shared navigation across Overview, Activities, activity details, Profile and the other signed-in features.
- Ivory, forest/sage and lime color roles; local DM Sans variable font; consistent Lucide icons.
- A dashboard using your actual verified totals, weekly aggregates, XP and recent activities. Example data appears only in the optional development preview.
- Tailwind CSS 4 utilities alongside the existing styles, with Preflight disabled to protect existing form and onboarding styles.
- Sonner success, loading and error toasts for actions. Relevant errors remain visible in the page.
- Next.js internal navigation, a shared route loading state, responsive cards and keyboard focus indicators.
- Chat drafts and history pagination reset when switching conversations, preventing a previous conversation’s draft from carrying across.
- Existing verified/unverified activity distinctions, authentication, onboarding, rewards and database rules are retained.

## Optional design preview without signing in

This is a development-only preview with clearly labelled example data. It does not call Supabase. In a separate Command Prompt window inside the web folder:

```bat
set PACECLUB_UI_PREVIEW=true
npm run dev
```

Open **http://localhost:3000/design-preview**. Use the preview buttons at the bottom to inspect success and error toasts. Navigation links lead to the real app routes and require your normal configuration and sign-in.

Afterwards stop the server, clear the flag with `set PACECLUB_UI_PREVIEW=`, and restart `npm run dev`.

The preview returns 404 in production even if that flag is set.

## Checks and limits

See `VALIDATION.md` for the checks performed and the browser/live-account checks still to complete. The visual mockup from the chat is a concept; the dashboard labels and graphs in the implementation use fields actually supplied by your database.
