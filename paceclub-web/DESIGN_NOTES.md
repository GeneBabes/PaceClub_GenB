# PaceClub interface design

## Color roles: approximate 60–30–10 balance

| Role | Colors | Use |
| --- | --- | --- |
| Dominant, about 60% | Ivory `#F6F5F1`, white `#FFFFFF` | Canvas, whitespace and data surfaces |
| Secondary, about 30% | Forest `#163E35`, sage `#EAF0E3` | Navigation, progress panel and supporting groups |
| Accent, about 10% | Lime `#D4EC8C` | Primary actions, selected navigation and XP progress |

The ratio is a composition guide, not a pixel quota. The sidebar changes size and the content varies by account. Pending and error statuses use labelled amber/red treatments so meaning does not rely only on color.

## Gestalt principles in the implementation

| Principle | Application |
| --- | --- |
| Proximity | Values, units and descriptions stay together; actions sit near the content they affect. |
| Similarity | Cards, icons, status labels and primary/secondary buttons share consistent treatments. |
| Common region | Progress, recent activity and navigation sections have clear visual boundaries. |
| Continuity | Repeated grid edges, spacing and typography make the page easy to scan. |
| Figure–ground | Ivory and white content contrast with forest navigation and progress surfaces. |

The sidebar reserves a stable icon rail. Hover expands it over the content without repeatedly shifting the page. Pinning reserves additional space on wide desktops. Keyboard focus expands the same navigation. Touch layouts use an explicit menu button.

## Components and feedback

- `app/components/app-shell.tsx`: persistent sidebar, header, drawer, cosmetics and connection feedback.
- `app/components/dashboard.tsx`: presentation of real dashboard data.
- `app/components/data.tsx`: action locking, Sonner notifications and persistent inline errors.
- `app/components/toaster.tsx`: a single toaster at the root of the application.
- `app/premium.css`: palette, composition, responsive behavior and reduced-motion support.
- `app/tailwind.css`: Tailwind theme/utilities with no global Preflight reset.
- `app/(member)/layout.tsx`: authenticated shared layout; public URLs remain unchanged.

Use one primary action in a section. Keep destructive actions visually distinct. Avoid showing success until the server operation has resolved. A toast supplements the page; errors that require a decision remain visible nearby.

## Design references

- Sonner: https://sonner.emilkowal.ski/getting-started
- Tailwind and Next.js: https://tailwindcss.com/docs/installation/framework-guides/nextjs
- Next.js navigation: https://nextjs.org/docs/app/getting-started/linking-and-navigating

## Next refinement

With a real signed-in account, check the pages at desktop, tablet and phone widths, including empty lists, long names, busy forms, failed requests and populated conversations. The shared components are ready for more detailed refinement of Play, Clubs and Community.
