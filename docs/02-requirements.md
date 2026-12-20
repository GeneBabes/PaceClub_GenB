# PaceClub business requirements and rules

The athlete records a walk, run or ride on a phone, submits it with a photo and can compete in a club challenge. Only a Verified, non-forfeited effort can earn official credit. A challenge also checks eligibility under its own rules.

BR-01 through BR-23 retain their original IDs. BR-20 is now Must because K5 requires mobile push and web alerts for real events. BR-24 through BR-42 cover additional project requirements and course evidence. BR-43 through BR-49 describe additional features.

Must identifies a project commitment. Should identifies a planned enhancement. Could identifies an optional feature. The course checklist distinguishes the professor’s minimum from product choices.

BR-12 and BR-13 follow the requirements, analysis and database design. Each distinct loss consumes one warning. A missed deadline or fourth loss forfeits the attempt. D02 leaves one boundary open. The team must confirm whether a return at exactly 15 seconds counts as on time.

**49 requirements** — 42 Must, 6 Should and 1 Could. The 19 detailed sections contain 161 clauses and one example each.

[Workflow steps](#eight-step-workflow) / [Requirements register](#requirements-register) / [Course checklist](#course-checklist) / [Open decisions](#decisions-to-confirm) / [Topic index](#find-a-rule)

## Eight-step workflow

| Step | Action | Requirements |
| --- | --- | --- |
| 1 | Register and sign in | BR-01, BR-24, BR-25, BR-43 |
| 2 | Choose a route, mode and challenge | BR-02, BR-03, BR-04, BR-05, BR-06, BR-33, BR-34, BR-35, BR-44 |
| 3 | Start on a phone | BR-07 |
| 4 | Record, pause, resume and recover | BR-08, BR-09, BR-10, BR-11, BR-12, BR-13, BR-26, BR-27, BR-28, BR-48 |
| 5 | Complete, attach media and submit | BR-14, BR-15, BR-16, BR-29, BR-37 |
| 6 | Check results, share and review progress | BR-17, BR-18, BR-19, BR-20, BR-30, BR-31, BR-32, BR-36, BR-38, BR-39, BR-45, BR-46, BR-47, BR-49 |
| 7 | Appeal and review a flag | BR-21, BR-22 |
| 8 | Apply the decision and refresh results | BR-23 |
| Across steps | Operations, quality and outdoor demonstration | BR-40, BR-41, BR-42 (steps 3–6) |

## Requirements register

### Sign-in, routes and starting

| ID | Step | Requirement | Business rule | Priority |
| --- | --- | --- | --- | --- |
| BR-01 | 1 | Users sign in on mobile or web. | Require a valid session on protected screens and actions. On expiry, protect unsent work, stop protected access and ask the user to sign in again. | Must |
| BR-02 | 2 | Athletes submit custom routes. | Require start and finish points and a valid path within permitted limits. Keep invalid work editable. A valid submission awaits Admin approval. | Must |
| BR-03 | 2 | Admins review and publish custom routes. | Only approved routes appear on the selection map. Record the reviewer and decision. A rejection stays unpublished and the creator receives a reason. | Must |
| BR-04 | 2 | Admins create predetermined routes. | Validate start, finish, geometry and limits first. Automatically approve a valid Admin route. Publish it only after a successful save. | Must |
| BR-05 | 2 | Athletes select a route and mode. | Require an approved route, activity type and either Solo or Competitive. Recheck availability at the start. A route closure blocks new starts. | Must |
| BR-06 | 2 | Admins manage challenges and ranking rules on the web. | Only platform Admins change official rules. Validate dates and values. Keep the version that governed each started activity, challenge and match. | Must |
| BR-07 | 3 | The phone requests location access. | Explain the purpose before recording. If denied, keep history accessible, block GPS recording and offer settings or retry. Revocation stops new location samples. | Must |

### Recording, connection and submission

| ID | Step | Requirement | Business rule | Priority |
| --- | --- | --- | --- | --- |
| BR-08 | 4 | The phone records a walk, run or ride. | Capture route, distance, duration, pace or speed and supported cadence or steps. Keep missing values unavailable. Never add step counts to a cycling result. | Must |
| BR-09 | 4 | Recording survives weak GPS and internet loss. | GPS can continue without internet. Use supported motion estimates when location degrades. Label reduced accuracy and missing segments. Never invent a route across a gap. | Must |
| BR-10 | 4 | The phone saves and restores unfinished work. | Save checkpoints locally under the owner. Restore only the last confirmed progress after interruption. Retain unsent Solo work and reconcile a live match with the server. | Must |
| BR-11 | 4 | Competitive mode matches two athletes and uploads live. | Start only with a matched opponent and a working connection. Each participant records under the same course and rules. Only Solo supports batch upload. | Must |
| BR-12 | 4 | The system counts distinct Competitive connection losses. | Add one warning per distinct loss for that athlete in that match. On warnings one to three, start a 15-second server timer. A timely return resumes play and keeps the count. | Must |
| BR-13 | 4 | The backend enforces forfeiture. | A missed deadline or fourth warning forfeits immediately. Notify the athlete and exclude the effort from XP and rankings. A late return, upload or successful sensor check cannot reverse it. | Must |
| BR-14 | 5 | Athletes finish and submit an activity. | Keep completed work available for review and photo attachment. Queue offline Solo submissions until confirmed. Finalize Competitive evidence live. Retry safely without duplicating a result. | Must |

### Verification, results and appeals

| ID | Step | Requirement | Business rule | Priority |
| --- | --- | --- | --- | --- |
| BR-15 | 5 | The backend accepts one submission per effort. | Bind the record to its owner, route, source and rule version. Reject conflicting retries. Keep incomplete transfers pending without credit. Confirm receipt before clearing the local queue. | Must |
| BR-16 | 5 | The backend verifies a submitted effort. | Check distance, pace, route consistency, timestamps and anomalies using the applicable rules. Record the checks and decision. Insufficient evidence is Flagged, with a reason. | Must |
| BR-17 | 6 | The system updates XP and rankings. | Only a Verified, non-forfeited, eligible effort contributes. Award XP at most once per activity. Recalculate the relevant standings without double counting any retry. | Must |
| BR-18 | 6 | Athletes see history and results on both platforms. | Show the latest status, date, measurements, quality and source. Distinguish provisional from official results. Label stale data and allow refresh. Keep raw traces private. | Must |
| BR-19 | 6 | The system tells athletes when an activity is flagged. | Give the owner an in-app reason and a route to the web appeal form. Withhold credit while unresolved. Notification failure never changes the decision. | Must |
| BR-20 | 6 | Mobile push and web alerts follow real events. | Generate alerts for actual forfeitures and appeal decisions for the affected athlete. Support mobile push and web alerts. Keep an in-app record when delivery fails or permission is denied. | Must |
| BR-21 | 7 | Athletes appeal a flag on the web. | Only the owner of a Flagged activity may file. Require a reason, accept permitted supporting evidence and allow one pending appeal per activity. Show its review status. | Must |

### Decisions, profiles and recording controls

| ID | Step | Requirement | Business rule | Priority |
| --- | --- | --- | --- | --- |
| BR-22 | 7 | Moderators decide appeals. | Only an authorized Moderator may approve or reject a pending appeal. Require a reason and record the reviewer and time. Reject conflicting decisions and preserve the first valid one. | Must |
| BR-23 | 8 | The system applies the decision and refreshes results. | Approval verifies the activity and applies eligible credit once. Rejection leaves it Excluded. Notify the athlete and refresh web and mobile results. A forfeiture still takes precedence. | Must |
| BR-24 | 1 | Users register and maintain their profiles. | Associate sign-in methods with one confirmed account. Preserve the profile across devices. Users may edit their display details and avatar but cannot set a privileged role or score. | Must |
| BR-25 | 1 | The system protects data on every request. | Enable row-level security (RLS) on every application table. Check role, ownership and membership on reads and writes, including direct requests, file access and live updates. | Must |
| BR-26 | 4 | Athletes pause, resume and finish. | Pause stops movement totals. Resume starts a separate segment. Finish freezes a Completed recording for review. Allow finishing while paused. Neither pause nor app switching freezes a live deadline. | Must |
| BR-27 | 4 | Mobile recording uses three sensors. | Use GPS/GNSS, accelerometer and gyroscope. Distinguish observations from estimates. Missing motion data alone cannot establish cheating. Label optional pedometer and heading data when available. | Must |
| BR-28 | 4 | The team demonstrates desk simulation. | Exercise normal movement, pauses, gaps and reconnection in a clearly labelled simulation. Keep practice data separate from verified activity, standings, rewards and territory. | Must |

### Photos, social interaction and clubs

| ID | Step | Requirement | Business rule | Priority |
| --- | --- | --- | --- | --- |
| BR-29 | 5 | Athletes submit an activity with a photo. | Support capture, compression, upload and viewing. Preserve completed work on denial or failure. Restrict media to its audience. Demonstrate playback of supported media under K2. | Must |
| BR-30 | 6 | Athletes share photo posts with an audience. | Sharing requires an explicit audience and a linked activity owned by the author. Show the allowed summary and photo. Keep exact coordinates, private evidence and sync information out of the feed. | Must |
| BR-31 | 6 | Members give or remove kudos. | Only authorized viewers may react. Allow one active kudos per viewer and post. Repeated requests leave the intended state unchanged. Removing kudos affects no official score. | Must |
| BR-32 | 6 | Members comment and report content. | Require a visible post and nonblank text. Recheck access at send time. Support removal and reporting. Hide moderated content from normal readers and preserve restricted review evidence. | Must |
| BR-33 | 2 | Athletes create and join clubs on web and mobile. | Use one active membership per athlete and club. Respect open or restricted entry. Enforce removal and leaving immediately. Membership never grants global administration. | Must |
| BR-34 | 2 | Club admins or coaches look after their own club. | Allow authorized membership management and assignment of approved challenges within that club. Coaches cannot change official scoring, approve routes or rule on appeals through their club role. | Must |
| BR-35 | 2 | Club members enter challenges. | Require an active eligible member, a valid event window and enrollment before starting. Apply the published goal, scope and cap. Credit a qualifying effort once to its original challenge. | Must |

### Live results, analytics and delivery evidence

| ID | Step | Requirement | Business rule | Priority |
| --- | --- | --- | --- | --- |
| BR-36 | 6 | The leaderboard updates live on two devices. | After eligible verification or appeal approval, refresh the correct standings on another authorized device without manual reload. Reconnect from current totals. Never use live GPS alone as a score. | Must |
| BR-37 | 5 | Athletes import GPX files on the web. | Validate the file and preserve its source. Show valid imports privately and explain invalid files. Never convert an import into a live recording or count it toward official results. | Must |
| BR-38 | 6 | The dashboard shows at least four personal charts. | Use the athlete’s own data for pace, distance, active time and personal bests. Show units, period, activity type and empty states. Separate provisional and excluded data from verified totals. | Must |
| BR-39 | 6 | The server generates an AI progress summary. | Use only permitted aggregate facts. Validate the response against them. Reject invented numbers or unsupported claims and present an ordinary factual summary if unavailable or invalid. | Must |
| BR-40 | All | Operators can detect service problems. | Capture errors, structured logs and an uptime check. Link failures to an event without exposing secrets, raw GPS points, private messages or appeal files. | Must |
| BR-41 | All | The team supplies quality evidence. | For the reviewed revision, supply passing continuous integration (CI), at least ten passing automated tests and a Lighthouse report identifying the page, build and test conditions. | Must |
| BR-42 | 3–6 | The team demonstrates outdoor mobile recording. | On a real phone, record outdoors with GPS and the two selected motion sensors, submit with a photo and show the resulting status on the web. A desk simulation cannot substitute for this demonstration. | Must |

### Additional PaceClub features

| ID | Step | Requirement | Business rule | Priority |
| --- | --- | --- | --- | --- |
| BR-43 | 1 | Athletes complete a clan quiz and tutorial. | Save answers, explain the recommendation and allow a choice among the four clans. Resume incomplete onboarding. Clan identity never changes access to clubs, verification or scoring. | Should |
| BR-44 | 2 | Athletes use personal and ranked game formats. | Keep personal quests, weekly goals, club totals and time trials distinct. Offer only approved formats. Enforce the published unlock rule without treating a weekly challenge as a live match. | Should |
| BR-45 | 6 | Members use global, clan, club and private chat. | Authorize each read and send. Require active group membership or an accepted private invitation. Support blocking, reports and safe conversation switching. | Should |
| BR-46 | 6 | Athletes earn and redeem cosmetic rewards. | Separate XP, competitive rank and spendable tokens. A purchase must grant ownership and debit once or do neither. Cosmetic choices cannot alter access or performance. | Should |
| BR-47 | 6 | Eligible loops claim territory. | Use a verified eligible loop inside an approved zone. Transfer only the overlap. Keep exact traces private and reverse invalidated claims by replaying eligible claims in order. | Could |
| BR-48 | 4 | An athlete can enable sudden-stop check-ins. | Prompt during a supported recording. Distinguish an explicit response, a call request and no response. Keep events private. A timeout never establishes that a person is safe. | Should |
| BR-49 | 6 | Athletes export their own results. | Require current ownership at generation and retrieval. Export only permitted data for the selected scope. Exclude other members’ private records, internal review notes and credentials. | Should |

## Course checklist

The course references are slides 10 and 13 of *Application Development and Emerging Technologies*. F1–F5 label the five Pace Club requirements in slide order. S1 and S2 identify the sensor and platform constraints. The evidence columns describe planned checks.

### Pace Club minimum and platform constraints

| Ref | Requirement | Related IDs | Evidence to prepare |
| --- | --- | --- | --- |
| F1 | Live GPS under weak signal | BR-07, BR-08, BR-09, BR-10, BR-26, BR-27 | Interrupt GPS during a real recording. Show labelled estimates or a gap, recovery and no jump in distance. |
| F2 | Photo feed, kudos and comments | BR-29, BR-30, BR-31, BR-32 | Publish to a permitted audience. From another account view the photo, react twice, leave a comment and check removal. |
| F3 | Clubs, challenges and a live board | BR-06, BR-17, BR-33, BR-34, BR-35, BR-36 | Enroll a member, submit an eligible effort and see the score change on a second device without refreshing. |
| F4 | Flag and appeal | BR-16, BR-19, BR-21, BR-22, BR-23 | A flagged effort scores zero. File on the web. Demonstrate approval and rejection on separate cases and replay one decision. |
| F5 | Pace, distance and personal bests | BR-18, BR-38 | Compare known recorded totals with the dashboard, including a best, a tie and a period with no qualifying results. |
| S1 | Sensor and demo minimum | BR-27, BR-28, BR-42 | Show GPS, accelerometer and gyroscope during desk simulation and on an outdoor phone recording. Identify the simulation explicitly. |
| S2 | Mobile and web boundary | BR-08, BR-18, BR-33, BR-37 | Record only on a phone. On web open the same history, manage club membership and import a GPX file. |

### Nine requirements for every app

| Ref | Requirement | Related IDs | Evidence to prepare |
| --- | --- | --- | --- |
| K1 | Authentication and access | BR-01, BR-24, BR-25 | Test a protected URL while signed out. Use a second account to test read and write denial. Inventory RLS on every application table. |
| K2 | Camera and media | BR-29, BR-30 | Show capture, a compressed file, successful upload and authorized viewing and playback. Include denial and failed upload recovery. |
| K3 | Location | BR-07, BR-09 | Deny location. Show blocked recording, a recovery action and working history. Grant it and retry. |
| K4 | Realtime | BR-36 | Observe a real qualifying change on a second device. Reconnect it and confirm the total still appears once. |
| K5 | Notifications | BR-13, BR-19, BR-20, BR-23 | Trigger a real decision. Show a mobile push and web alert for the correct recipient. Test denied push with the in-app record intact. |
| K6 | AI feature | BR-39 | Use the server to summarize known totals. Force an invalid response and a service error. Both must produce factual fallback text. |
| K7 | Quality evidence | BR-41 | Attach passing CI, at least ten passing automated tests and a dated Lighthouse report for the reviewed revision. |
| K8 | Operations | BR-40 | Show a captured controlled error, a redacted log entry and a scheduled uptime check including failure and recovery. |
| K9 | Analytics dashboard | BR-38 | Open four charts from the signed-in athlete’s own records. Change the date range and compare values against known efforts. |

## Decisions to confirm

| Ref | Area | Decision still needed |
| --- | --- | --- |
| D01 | Routes and GPS | Approve route bounds, geometry limits, start and finish tolerances, sampling interval, gaps, speed thresholds by activity type and acceptable fallback evidence. |
| D02 | Match policy | Agree matching bands, ready timeout, connection-loss detection, shared outages, withdrawals and ties. Proposed boundary is server receipt at or before 15.000 seconds. |
| D03 | Results and awards | Approve XP formula, board scopes, tie treatment, event cutoffs, caps, late Solo entries and corrections. Game amounts remain design choices. |
| D04 | Photo and files | Confirm whether every private submission requires a photo. Choose playable media, file limits, retry period and acceptable GPX validation limits. |
| D05 | Appeals and privacy | Set filing and review periods, evidence types, retention by record, account closure and deletion rules. Assign an independent reviewer for conflicts. |
| D06 | Club and social controls | Approve coach delegation, joining rules, audience defaults, reporting powers, rate limits, moderation appeals and membership cutoffs. |
| D07 | Additional features | Approve which enhancements ship, clan transfers, unlocks, territory closure tolerance and play areas, and check-in triggers, timing and device support. |
| D08 | Delivery criteria | Name the review build, test devices, dashboard periods, maximum live delay, uptime interval and incident owner. Record outcomes only after tests run. |

## Find a rule

| Topic | Requirements | Detailed clauses |
| --- | --- | --- |
| [Accounts and authority](#acc-accounts-and-authority) | BR-01, BR-24 and BR-25 | ACC-01 to ACC-09 |
| [Route submission and approval](#rte-route-submission-and-approval) | BR-02 to BR-05 | RTE-01 to RTE-09 |
| [Recording and sensor quality](#rec-recording-and-sensor-quality) | BR-07 to BR-10, BR-26 and BR-27 | REC-01 to REC-09 |
| [Recovery, sync and imported files](#syn-recovery-sync-and-imported-files) | BR-10, BR-14, BR-15, BR-28 and BR-37 | SYN-01 to SYN-09 |
| [Live Competitive matches](#mat-live-competitive-matches) | BR-05 and BR-11 | MAT-01 to MAT-09 |
| [Disconnects and reconnects](#net-disconnects-and-reconnects) | BR-12 and BR-13 | NET-01 to NET-09 |
| [Verification and eligibility](#ver-verification-and-eligibility) | BR-15 to BR-17 | VER-01 to VER-09 |
| [Appeals and moderation](#apl-appeals-and-moderation) | BR-21 to BR-23 | APL-01 to APL-09 |
| [Results, alerts and reporting](#rpt-results-alerts-and-reporting) | BR-17 to BR-20, BR-36, BR-38 and BR-49 | RPT-01 to RPT-08 |
| [Photos, playback and the feed](#med-photos-playback-and-the-feed) | BR-14, BR-29 to BR-32 | MED-01 to MED-08 |
| [Clubs, coaching and membership](#clb-clubs-coaching-and-membership) | BR-33 to BR-36 | CLB-01 to CLB-08 |
| [Challenges and club goals](#chl-challenges-and-club-goals) | BR-06, BR-35 and BR-44 | CHL-01 to CHL-09 |
| [Onboarding and clan identity](#cln-onboarding-and-clan-identity) | BR-24, BR-43 and BR-44 | CLN-01 to CLN-09 |
| [Ranking, prizes and purchases](#rew-ranking-prizes-and-purchases) | BR-17, BR-35, BR-44 and BR-46 | REW-01 to REW-08 |
| [Messaging and member conduct](#msg-messaging-and-member-conduct) | BR-32 and BR-45 | MSG-01 to MSG-08 |
| [Territory ownership](#trr-territory-ownership) | BR-47 | TRR-01 to TRR-08 |
| [Private check-ins and service limits](#saf-private-check-ins-and-service-limits) | BR-48 | SAF-01 to SAF-08 |
| [AI summaries and data boundaries](#aix-ai-summaries-and-data-boundaries) | BR-25, BR-38 and BR-39 | AIX-01 to AIX-07 |
| [Access checks and release evidence](#ops-access-checks-and-release-evidence) | BR-25, BR-28 and BR-40 to BR-42 | OPS-01 to OPS-08 |

## Detailed rules and edge cases

Core reflects the project requirements or course minimum. Design identifies a previously discussed product choice. Draft identifies a proposed decision for review. Core clauses apply within the relevant feature scope. A Draft entry proposes how to handle a case. When the requirement is mandatory, its baseline behavior still applies. An approved rule version governs each started effort.

### ACC. Accounts and authority

**BR-01, BR-24 and BR-25.** One PaceClub account owns a person’s records on web and mobile. A role grants only the actions listed for it.

| Rule | Basis | Situation | Outcome |
| --- | --- | --- | --- |
| ACC-01 | Core | Sign-in | Require a valid session before showing member data. If sign-in fails or the session expires, request sign-in again and deny the protected action. |
| ACC-02 | Core | Existing account | Opening the same account on another device loads the same profile and progress. Repeating the sign-in callback cannot create a second profile. |
| ACC-03 | Draft | Another provider | Link a new sign-in method only after proof of control. A matching display name or an unverified email cannot transfer activity history or privileges. |
| ACC-04 | Core | Athlete | Athletes may manage their own profile, propose a route, record activities, view permitted results and appeal their own flagged activities. They cannot edit verified totals or grant roles. |
| ACC-05 | Core | Admin | Admins may review routes, publish predetermined routes and manage challenge and ranking rules. Admin status alone does not authorize appeal decisions. |
| ACC-06 | Core | Moderator | Moderators may inspect the evidence needed to resolve assigned flags and appeals. This role alone grants no authority to change routes, ranks or challenge rules. |
| ACC-07 | Draft | Role changes | Only a designated project operator may grant or remove a privileged role. Record who made the change, when and why. Recheck permission on the next protected action. |
| ACC-08 | Draft | Lost access | A suspended account loses protected actions across devices. A sign-out clears the visible account and chat state. Keep unsent recordings available only to their original owner. |
| ACC-09 | Draft | Conflicting edits | If two devices update the same setting, detect the stale copy and show the current value before accepting a replacement. Never overwrite protected fields through profile edits. |

**Example**  
An athlete becomes a club owner. Can they approve a route? No. Club ownership changes permissions inside that club only. Route approval belongs to an Admin.

### RTE. Route submission and approval

**BR-02 to BR-05.** An approved course is a reusable plan. An athlete’s actual GPS trace remains a separate, private activity record.

| Rule | Basis | Situation | Outcome |
| --- | --- | --- | --- |
| RTE-01 | Core | Available routes | The route list offers approved athlete submissions and predetermined routes published by an Admin. Pending and rejected routes stay out of the start list. |
| RTE-02 | Core | Start choice | Require a valid route and a selected mode, Solo or Competitive. If a route becomes unavailable before the start, show why and ask the athlete to select again. |
| RTE-03 | Core | New submission | Require the name, ordered path and start and finish points. Reject missing points, invalid coordinates and routes beyond approved limits. A valid custom route enters Pending approval. |
| RTE-04 | Core | Route review | Admins approve or reject pending custom routes. Save the reviewer and any rejection reason. Automatically approve a valid Admin-created route. No route goes on the map after a failed save. |
| RTE-05 | Draft | Corrections | Notify the creator of a rejection and its reason. A corrected route can return to review. Preserve the earlier decision. A material path edit requires a new version and fresh approval. |
| RTE-06 | Draft | Version in use | Bind a start to one course version and its rules. A later edit cannot change a recorded distance, move a finish line or replace evidence in an appeal. |
| RTE-07 | Draft | Route closure | Retiring a route blocks new starts. For an urgent closure during use, tell participants to stop, preserve their records and void the affected contest without a loss penalty. |
| RTE-08 | Draft | Course completion | Use the approved direction, ordered checkpoints and start and finish tolerances. Starting late on the course, cutting a section or passing close to the finish alone earns no course result. |
| RTE-09 | Draft | Offline selection | Permit an offline Solo start with a saved approved version. Verify its validity for the recorded start when it syncs. If uncertain, keep the record for review and withhold course credit. |

**Example**  
Can a member publish a friend’s recorded path as a new course? No. A submission must exclude another athlete’s private trace unless that athlete authorizes its use. Course approval never publishes the original activity.

### REC. Recording and sensor quality

**BR-07 to BR-10, BR-26 and BR-27.** Walk, Run and Ride use separate statistics. During recording, the app distinguishes measured movement, estimated values and missing information.

| Rule | Basis | Situation | Outcome |
| --- | --- | --- | --- |
| REC-01 | Core | Location access | Ask for location access before recording. If denied, explain how to enable it and block GPS recording. If revoked mid-session, stop adding points and mark a gap. |
| REC-02 | Core | Sensor availability | Use GPS for route and distance. Use the accelerometer and gyroscope as supporting motion evidence. Label unavailable or estimated readings. A missing sensor alone cannot prove misconduct. |
| REC-03 | Draft | Starting a session | Require a selected activity type and a usable starting position. Allow only one active recording per athlete. Offer to resume, finish or discard their draft before another start. |
| REC-04 | Core | Weak GPS | Continue GPS collection without internet. If GPS weakens, use available accelerometer or walking/running step estimates, labelled reduced accuracy. Mark unsupported intervals unavailable. Never invent coordinates. |
| REC-05 | Core | Pause and resume | Pause stops active time and distance. Resume starts a new segment. Never draw distance across a pause, lost GPS interval or missing part of a recording. |
| REC-06 | Design | App interruption | The foreground recorder pauses on screen lock or app switching. Tell the athlete that tracking paused. A match clock or reconnection deadline can still run. Restore the latest checkpoint on return. |
| REC-07 | Core | Units and time | Store metres, seconds and UTC timestamps. Reject negative values and end times before the start. Use null for unsupported readings. Pedometer steps apply to walks and runs only. Heading is optional. |
| REC-08 | Draft | Finish | Show time, distance, pace or speed and the recorded segments. Keep an empty session or one below an agreed minimum out of submission. Explain the issue and preserve the draft for a permitted retry. |
| REC-09 | Draft | Discard | Ask for confirmation before removing a local draft. A discard stops further recording. It cannot withdraw an already submitted result or cancel an active match without applying match rules. |

**Example**  
An athlete walks 400 m, pauses for a bus ride and walks 600 m. The two accepted segments total 1 km. The bus journey adds no distance. Any elapsed-time contest still counts the pause.

### SYN. Recovery, sync and imported files

**BR-10, BR-14, BR-15, BR-28 and BR-37.** Saved on device, queued, submitted and verified describe different events. Only the last of these can support an official result.

| Rule | Basis | Situation | Outcome |
| --- | --- | --- | --- |
| SYN-01 | Core | Interrupted session | Save recording progress locally. After a crash or restart, recover the last durable checkpoint. Preserve unsent points and avoid adding time for the period when tracking stopped. |
| SYN-02 | Core | Offline Solo finish | Allow review and queue the upload under the original account. Show that the activity is waiting to sync. Internet loss alone does not forfeit a Solo activity. |
| SYN-03 | Core | Partial upload | Retry with the original activity and point identifiers. If a batch fails, resume the missing work. Keep the local copy until the server confirms the complete submission. |
| SYN-04 | Core | Lost confirmation | If the final response is lost, check the existing submission before writing again. A repeated tap or retry must yield one activity, one set of points and one credit decision. |
| SYN-05 | Draft | Conflicting copy | If a retry uses the same identifier with different evidence, stop the overwrite. Retain both versions for review. Do not combine two devices’ traces into one official effort. |
| SYN-06 | Draft | Storage failure | Warn when a checkpoint cannot be saved. Stop safely at the last successful save, offer recovery and indicate any missing interval. Never label an incomplete upload successful. |
| SYN-07 | Draft | GPX import | On web, keep imported files private. Validate size, file structure and ordered track points before saving. Reject malformed data. Never let a renamed file create a GPS recording or supply match evidence. |
| SYN-08 | Core | Practice | Label simulations and imports. Exclude both from ranked unlocks, verified GPS totals, official challenges, leaderboards, XP, tokens and territory claims. |
| SYN-09 | Draft | Late upload | Check an offline Solo effort against its recorded start and finish. Apply the published late-entry rule to uploads received after the contest deadline. Keep valid personal history even when event credit is closed. |

**Example**  
The connection fails after the server accepts a run. What happens on retry? The server returns the existing record. A second run, duplicate distance and another award would all be errors.

### MAT. Live Competitive matches

**BR-05 and BR-11.** Live matches require athletes to participate at the same time. A weekly distance challenge can accept separate efforts without creating a live match.

| Rule | Basis | Situation | Outcome |
| --- | --- | --- | --- |
| MAT-01 | Core | Mode selection | Solo allows independent effort. Competitive requires an approved route, live connection and matched opponent. One participant record links each athlete to one matching recording. Solo uses no match record. |
| MAT-02 | Draft | Eligibility | Apply the Play unlock rule to live entrants. Check current eligibility before matching and again before the start. A blocked or ineligible entrant cannot use an invitation to bypass the check. |
| MAT-03 | Draft | Matchmaking | Match distinct eligible athletes on the same route version, activity type, direction and scoring format. Exclude self-matches and duplicate entries. Publish any additional matching bands before use. |
| MAT-04 | Draft | Waiting | Show the proposed conditions before acceptance. If nobody matches or an athlete cancels before the official start, release the waiting place with no result, reward or penalty. |
| MAT-05 | Draft | Ready check | Start only after all required entrants accept, pass the connection check and have usable GPS. Cancel an incomplete start if the ready period expires. A pre-start failure consumes no warning. |
| MAT-06 | Draft | Official clock | Use a shared start signal and the same course rules for every entrant. Ignore movement before that signal. Pauses, app switching and temporary disconnection do not stop elapsed contest time. |
| MAT-07 | Draft | During a match | Give competitors only the progress needed for the event, such as checkpoint and elapsed time. Do not show another athlete’s exact live location, phone details or private route. |
| MAT-08 | Draft | Finish and result | Record finishing order provisionally. For a race, compare verified elapsed times on the same course. If a result is disputed or evidence is missing, hold dependent standings and rewards. |
| MAT-09 | Draft | Withdrawal | A voluntary exit after the official start ends that entrant’s attempt. Preserve personal evidence. If no opponent completes an eligible effort, award no automatic victory. |

**Example**  
Can a runner race a cyclist over the same 5 km route? No under the proposed matching rule. The course matches, but the activity types differ. They may still belong to the same club.

### NET. Disconnects and reconnects

**BR-12 and BR-13.** The first three warnings allow 15 seconds each. Warning four or a timeout forfeits the attempt. D02 covers the exact boundary and outage detection.

| Rule | Basis | Situation | Outcome |
| --- | --- | --- | --- |
| NET-01 | Core | Connection loss | Add one warning at each distinct loss. The first three allow 15 seconds each. A timeout or fourth warning forfeits the attempt, removes credit and notifies the athlete. Solo sync never uses this timer. |
| NET-02 | Draft | First loss | Start the timer at the server’s recorded loss event. Show the remaining time. Count one continuous outage once, even if the phone retries several times. |
| NET-03 | Draft | Return by 15 s | Accept a confirmed return to the same match and account at or before 15.000 seconds. Keep the warning used and the original start time. A button tap alone does not confirm a return. |
| NET-04 | Core | Return after 15 s | After the deadline, the attempt is Forfeited. Keep its record for history. A later connection cannot reopen the match, batch a Competitive effort or restore credit. |
| NET-05 | Draft | Second and third | A new outage after a confirmed return starts another window. The athlete may recover from the second and third losses under the same rule. A new match starts at zero warnings. |
| NET-06 | Core | Fourth loss | The fourth distinct loss produces warning four and immediate forfeiture. Do not start another grace period. Keep the event, outcome and notification. |
| NET-07 | Draft | Service outage | If a system failure prevents a fair start or finish, suspend the affected result for review. Void it without fault if the outcome cannot be established. Do not infer an opponent’s win. |
| NET-08 | Draft | Missing GPS | A connected athlete with poor GPS has a tracking issue. Flag or exclude unsupported movement under verification rules. Never consume a connection warning purely because location quality dropped. |
| NET-09 | Draft | Finish conflict | An acknowledged finish takes precedence over a later dropped connection. If finish and loss ordering is uncertain, retain both events and hold the result for review. |

**Example**  
The connection returns after 14 s, 15 s and 16 s in separate trials. The first two returns are on time under the proposed inclusive boundary. The third misses the deadline. A fourth separate loss ends the attempt even if brief.

### VER. Verification and eligibility

**BR-15 to BR-17.** Verification answers whether a recorded effort is credible. Each challenge or game then checks whether that particular effort qualifies under its own rules.

| Rule | Basis | Situation | Outcome |
| --- | --- | --- | --- |
| VER-01 | Core | Submission | Freeze the owner, source, timestamps, points and activity type once accepted. The athlete cannot change evidence, verification status, an official metric or an award directly. |
| VER-02 | Core | Pending | Keep an accepted activity Submitted with verification Pending until checks complete. Show reported figures as provisional. An unavailable verifier leaves it pending and retryable without scoring it. |
| VER-03 | Core | Recalculation | Recalculate distance from valid consecutive points in each segment and duration from recorded intervals. Use server-verified measurements for official progress. Never accept a typed total as proof. |
| VER-04 | Core | Suspicious effort | Flag insufficient or contradictory evidence, impossible speed or inconsistent time order. Give a specific reason and withhold official credit while the case is unresolved. |
| VER-05 | Draft | Duplicate effort | Distinguish an upload retry from a new identifier carrying the same effort. Reuse a confirmed retry and hold overlapping or copied evidence for review before issuing another award. |
| VER-06 | Core | Verified | Only Verified, non-forfeited efforts enter official totals. Apply route, source, membership, mode, date and cap rules separately before granting event credit. |
| VER-07 | Draft | Unfinished course | An honest partial effort may count toward personal distance if verified. It cannot count as a route completion, time-trial finish, territory loop or live win without the required evidence. |
| VER-08 | Design | Later reversal | If a verified result is revoked, remove only its contributions. Recalculate affected totals, awards, eligibility, standings and territory. Keep the original decision and its correction. |
| VER-09 | Core | Repeated checks | Keep each verification reason and rule version. One effective decision governs a submission. Only the backend may assign a verification status. Repeated processing cannot award credit twice. |

**Example**  
Is a verified 4.9 km run a completed 5 km time trial? No. It may contribute 4.9 km to eligible distance totals. Rounding a displayed number cannot supply missing course evidence.

### APL. Appeals and moderation

**BR-21 to BR-23.** An athlete can challenge a flag on their own activity. Appeal status and activity status remain separate so that filing a case never awards points by itself.

| Rule | Basis | Situation | Outcome |
| --- | --- | --- | --- |
| APL-01 | Core | Right to appeal | Use the web appeal form for the signed-in athlete’s own Flagged activity only. A shared post or guessed ID gives no access. Forfeiture alone has no appeal under BR-21. |
| APL-02 | Core | Filing | Require an explanation tied to the flagged activity. Allow optional supporting evidence. Incomplete forms remain editable. Preserve the original trace and keep the evidence private. |
| APL-03 | Core | Duplicate request | Allow one pending appeal per activity. A repeat submission returns the open case. If the status has changed, refresh the activity before accepting any request. |
| APL-04 | Core | Independent review | Only a Moderator can decide an appeal. Require an independent reviewer. Admin or club authority alone never grants review access. |
| APL-05 | Draft | Conflict of interest | Reassign a case if the reviewer competed in the affected match or stands to gain from the ruling. If no independent reviewer is available, leave the case pending and tell the athlete. |
| APL-06 | Core | Approval | Record the reviewer, decision, reason and time. Mark the activity Verified and reevaluate eligibility under the original event rules. Grant a qualifying award only once. |
| APL-07 | Core | Denial | Record the reason and final rejection. Show Excluded, notify the athlete and withhold all credit. Keep the original flag and decision. The standard appeal flow is closed. |
| APL-08 | Core | Concurrent review | Only the first valid decision on an open case takes effect. A second reviewer must see the new state. Record the decision and the resulting change to eligible credit together. |
| APL-09 | Draft | Closed event | Notify the athlete of the result. Recompute affected historical standings when a decision changes after event close. Correct earlier awards by recording the difference. |

**Example**  
Can a Moderator reject a rival’s appeal to protect their own rank? No under the proposed conflict rule. The case moves to an independent reviewer and disputed credit remains on hold.

### RPT. Results, alerts and reporting

**BR-17 to BR-20, BR-36, BR-38 and BR-49.** A live board shows the latest eligible scores. An unverified GPS position, a photo or a notification can never add to a score.

| Rule | Basis | Situation | Outcome |
| --- | --- | --- | --- |
| RPT-01 | Core | Visibility | An athlete can see their own history and permitted standings. A shared row contains only the public identity, relevant scope, result and rank. Keep raw samples and case evidence private. |
| RPT-02 | Core | Two devices | After a result changes, send a scoped update to authorized viewers. Reconnect by fetching current standings. Showing an offline copy requires a last-updated indicator. |
| RPT-03 | Draft | Metric definitions | Add accepted segment distance in metres. Active time excludes pauses. Pace is total active minutes divided by valid kilometres. Show no pace for zero distance. Use elapsed time for a timed race. For cycling, show km/h when time is positive. |
| RPT-04 | Draft | Personal bests | Compare the same activity type, route or standard distance, timing basis and rules. Use the fastest verified completion for time and the longest verified distance for endurance. Show no best without a qualifying result. |
| RPT-05 | Draft | Charts | Group by the selected local dates. Show weekly distance, weekly active minutes, pace trend and best times for a comparable distance. Divide total time by total distance for aggregate pace. Do not average displayed paces. |
| RPT-06 | Core | Alert delivery | Each real event targets its recipient and related record. Keep an in-app notice and issue the relevant web alert and mobile push. A failed push must not remove the notice or repeat the result. |
| RPT-07 | Draft | Duplicate alerts | One event for one recipient produces one inbox item. Retrying delivery does not repeat the award. Read status belongs to that recipient. A withdrawn permission suppresses further pushes to that device. |
| RPT-08 | Draft | Export | Limit exports to the signed-in owner and selected period. Include units, source and status. Recheck access before download. Mark an incomplete export as failed and allow a retry. |

**Example**  
Two runs cover 1 km in 5 minutes and 3 km in 21 minutes. The combined pace is 26 ÷ 4 = 6.5 minutes per km, or 6 min 30 s/km. Taking the simple mean of 5 and 7 would understate the time.

### MED. Photos, playback and the feed

**BR-14, BR-29 to BR-32.** A photo can accompany a submission without appearing in the feed. Publication requires a separate audience choice.

| Rule | Basis | Situation | Outcome |
| --- | --- | --- | --- |
| MED-01 | Draft | Photo requirement | Use one photo for the standard submission flow. If camera access is denied, allow an existing photo where permitted or save Completed for later. Confirm whether a private, photo-free submission will be allowed. |
| MED-02 | Core | Failed transfer | Keep the activity and selected photo linked while retrying. Confirm the media upload before displaying it as attached. A failed photo does not create a second activity, post or award. |
| MED-03 | Draft | Live exception | Live Competitive evidence still reaches the server at finish. If its photo is missing, hold final submission for attachment. Never replay the match as an offline Solo batch or extend a reconnect timer. |
| MED-04 | Core | Capture and play | Capture, compress, upload and reopen media as an authorized viewer. Demonstrate playback of a supported media file as well as viewing a photo. The media format needs team confirmation. |
| MED-05 | Core | File checks | Validate actual type, size and readability. Strip photo location metadata before sharing. Reject unsupported or corrupt files with a useful reason. Clean up abandoned uploads when no longer needed. |
| MED-06 | Draft | Publication | Default to private. Publish a verified activity with its photo to the chosen club or signed-in feed. Remove the public summary if verification is withdrawn. Never expose the raw route through a post. |
| MED-07 | Core | Kudos and replies | Recheck visibility when reacting, commenting or loading media. Ignore duplicate reaction requests. Keep comments tied to the correct post. Removing a post hides its interactions. |
| MED-08 | Draft | Takedown | Let authors remove their own content and members report abuse. A designated reviewer records a reason for hiding content. Removing a post never deletes the underlying private activity or changes XP. |

**Example**  
The phone uploads the picture, but saving the post fails. Keep the activity private. Retry the post against the existing upload. A second post or another verification request is unnecessary.

### CLB. Clubs, coaching and membership

**BR-33 to BR-36.** A club is a group that athletes choose to join. The same club can include several clans. Club authority ends at the club boundary.

| Rule | Basis | Situation | Outcome |
| --- | --- | --- | --- |
| CLB-01 | Draft | Creation | Require a signed-in creator and a nonblank club name. Assign the creator as owner in the same operation. Do not create an ownerless club if membership creation fails. |
| CLB-02 | Draft | Entry | Open clubs admit an eligible athlete once. Restricted clubs require approval by authorized club staff. A pending or rejected request gives no access to private club data. |
| CLB-03 | Core | Club authority | A club admin or coach may assign an approved event to members. Only a platform Admin may change an official ranking formula, publish a route or activate a new rule version. |
| CLB-04 | Draft | Role limits | Grant and revoke coaching duties within one identified club. Coaches see authorized rosters and permitted progress. They cannot inspect private GPS traces, appeals or safety records through membership. |
| CLB-05 | Draft | Transfer | Transfer control to an active member before a sole owner leaves. Complete the transfer together with the role change. If it fails, retain the original owner. |
| CLB-06 | Draft | Removal | On leaving or removal, revoke private membership access immediately, including live updates and new entries. Recheck access when sending or downloading. Preserve contributions earned while eligible. |
| CLB-07 | Draft | Mid-activity exit | Require eligible membership at start and finish for new club credit. If membership ends during an effort, retain eligible personal results only. Later rejoining cannot backfill the missing membership period. |
| CLB-08 | Draft | Archive | Close enrollment before archiving. Preserve historical standings and outcomes. Resolve open contests under their published cancellation rules and notify affected members. |

**Example**  
An athlete belongs to two clubs. Can both claim one run? Under the proposed single-selection rule, only the chosen challenge receives credit. Personal history shows the activity once.

### CHL. Challenges and club goals

**BR-06, BR-35 and BR-44.** Personal quests, ranked weekly challenges, club goals and fixed-distance time trials use separate eligibility and scoring rules.

| Rule | Basis | Situation | Outcome |
| --- | --- | --- | --- |
| CHL-01 | Core | Who may create | Only platform Admins change official challenges and ranking rules through the portal. Scoped organizers may select permitted templates. A personal goal cannot rewrite platform scoring. |
| CHL-02 | Design | Definition | Specify title, activity type, mode, scope, goal, daily cap and dates. The current form offers 1–90 whole days and time-trial distances of 1, 5, 10, 21.097 or 42.195 km. |
| CHL-03 | Draft | Validation | Reject blank titles, invalid scopes, nonpositive distances or caps, and deadlines before the start. Display units, eligibility, time zone, review period and prizes before joining. |
| CHL-04 | Core | Joining | A challenge must be open. Require the athlete to join before starting the recorded effort and select the challenge in the recorder. Joining after a run starts cannot backdate its credit. |
| CHL-05 | Core | Fixed terms | An official rule change creates a new version. Started activities and matches keep their original terms. A challenge has one rule set, a start and a later end. |
| CHL-06 | Draft | Time boundary | Accept activity starts at or after opening and before closing. Require completion by closing. Store exact instants and display deadlines in Philippine time. A finish exactly at closing qualifies. |
| CHL-07 | Core | One selection | An activity can link to zero or one challenge. Count personal statistics once. A challenge result must use the challenge’s own rules and the athlete’s actual enrollment. |
| CHL-08 | Design | Shared progress | Sum eligible contributions of club members toward one goal. Leaving later preserves credit already earned. Joining a new club never moves past contributions to its total. |
| CHL-09 | Draft | Cancellation | An authorized organizer may cancel for a documented reason. Notify members, close new entries, keep personal histories and withhold unearned contest prizes. Review any already issued prizes. |

**Example**  
An athlete starts at 8:00, joins at 8:05 and finishes at 8:30. The effort began before enrollment. It may enter personal history after verification but contributes nothing to that challenge.

### CLN. Onboarding and clan identity

**BR-24, BR-43 and BR-44.** The quiz recommends a clan. An athlete’s choice affects identity and appearance, while the same eligibility rules apply to all four clans.

| Rule | Basis | Situation | Outcome |
| --- | --- | --- | --- |
| CLN-01 | Design | First visit | After sign-in, resume the first incomplete step. A user with no confirmed clan starts or resumes the quiz. A user with a clan and unfinished tutorial resumes the tutorial. |
| CLN-02 | Design | Quiz answers | Accept only listed choices for the current question. Save progress to the signed-in profile. On a failed save, keep the answer visible and offer a retry. |
| CLN-03 | Design | Recommendation | Use pace, goals, exploration and group preferences to explain the result. The four options are Virtus, Sapientia, Constantia and Libertas. |
| CLN-04 | Design | Tied scores | Show every top-scoring clan when answers tie. Let the athlete review earlier answers and recalculate the result without losing other answers. |
| CLN-05 | Design | Confirmation | Allow the athlete to choose any of the four clans. Store exactly one current clan only after confirmation. Reject an unknown clan or a skipped quiz step. |
| CLN-06 | Design | Tutorial | Teach starting, pausing, finishing, submitting and checking results. Mark completion only after the last step saves. Returning members with both requirements complete go to Home. |
| CLN-07 | Design | Clan privileges | A clan may affect badges, colors and suggestions. It never changes verification, route access, prices or points. Several clans may share a club. |
| CLN-08 | Draft | Later changes | Until a transfer policy is approved, require a documented correction for a change after confirmation. End old clan chat access and preserve recorded activities, purchases and earned credit. |
| CLN-09 | Design | Competition gate | Keep Solo and personal quests available after onboarding. The ranked Play design requires the tutorial and three verified, non-forfeited GPS activities across at least two Philippine calendar dates for ranked play. |

**Example**  
Do three verified walks on Saturday unlock ranked play? No. A qualifying activity on another Philippine date is still needed. Switching clans cannot satisfy that condition.

### REW. Ranking, prizes and purchases

**BR-17, BR-35, BR-44 and BR-46.** XP tracks participation, rank points track contest performance and tokens buy cosmetics. Each balance requires a distinct reason for change.

| Rule | Basis | Situation | Outcome |
| --- | --- | --- | --- |
| REW-01 | Core | Eligibility | Rank only eligible Verified, non-forfeited activities within the published scope and rule version. A completed goal or a profile badge alone cannot establish eligibility. |
| REW-02 | Draft | Daily cap | For a distance event, credit the smaller of eligible distance and remaining daily allowance. Count no negative value. Assign the activity to its Philippine start date and use the same ordering on every recalculation. |
| REW-03 | Design | Time trial | Compare the fastest eligible elapsed time for the specified distance. Pausing cannot improve that time. Compare unrounded values before formatting the board. |
| REW-04 | Design | Goal prizes | The Play design offers 50 tokens once per distance goal. For a shared goal, each eligible contributor earns the award once, even when another member completes the target. |
| REW-05 | Design | Ranked awards | The Play design allows finalization after a 48-hour review, with 100 tokens and 100 season rank points for first place. Tied winners share first place. Confirm the award split before publishing terms. |
| REW-06 | Draft | Ties | A proposed ranking of 1, 1, 3 gives equal scores the same place. If approved, pay the full first-place award to each tied winner. Stable display order never breaks a sporting tie. |
| REW-07 | Design | Purchase | Show the price and balance. Check active catalog item, ownership and balance together. Reject insufficient funds or an owned item without charging. Equipping requires ownership. |
| REW-08 | Draft | Correction | Recompute affected awards after a valid correction and record the change once. Keep the prior record. If awarded tokens were already spent, hold the disputed balance for review before further redemption. |

**Example**  
A runner has 2 km left under a daily cap and records 5 km. A qualifying run adds 2 km to the event and 5 km to personal distance. Retrying adds nothing extra.

### MSG. Messaging and member conduct

**BR-32 and BR-45.** A user’s ability to open a conversation, receive live messages and send new content follows their current permissions.

| Rule | Basis | Situation | Outcome |
| --- | --- | --- | --- |
| MSG-01 | Design | Global chat | Only active signed-in members may participate. Enforce the same restrictions during history retrieval, live subscriptions and message submission. |
| MSG-02 | Design | Clan and club | Require the current clan or an active membership in the linked club. Leaving, removal or a clan transfer ends the old room’s protected access. |
| MSG-03 | Design | Private chat | Limit a direct conversation to two distinct accepted participants. A pending invitation allows acceptance or decline. Reject invitations to oneself and reuse an existing pair’s conversation. |
| MSG-04 | Draft | Blocking | Prevent new private invitations and direct contact in either direction after a block. In shared rooms, hide blocked content from the blocker without deleting another member’s history. |
| MSG-05 | Draft | Safe sending | Reject blank, over-limit or excessively frequent messages. Give a failed message a retry option. One send identifier can create only one message in its original conversation. |
| MSG-06 | Design | Switching rooms | Clear the previous conversation’s visible draft, messages and scroll position. An old response arriving late must not populate the newly selected room. |
| MSG-07 | Draft | Report review | Accept a report with a target and reason. Show a designated reviewer only the content needed for that report. An ordinary club role or appeal permission cannot open unrelated private conversations. |
| MSG-08 | Draft | Removed content | Hide moderated content from the normal audience and prevent further interaction. Preserve a restricted action record and a reason under the approved retention policy. |

**Example**  
A club removes a member while their chat window is open. The next message and history request are denied. Live delivery stops. A queued send cannot bypass the membership change.

### TRR. Territory ownership

**BR-47.** Territory is an optional game layer. An ordinary verified activity can remain valid even when its route fails the separate land-claim checks.

| Rule | Basis | Situation | Outcome |
| --- | --- | --- | --- |
| TRR-01 | Design | Approved area | Only an authorized Admin may open a play zone. Require an eligible selected zone and a verified GPS walk or run. Exclude imports, simulations and forfeits before testing the shape. |
| TRR-02 | Draft | Closure test | Accept a simple continuous loop returning within the agreed closure tolerance. Reject open paths, self-crossings, zero area, major gaps or a track outside the permitted boundary. Show the cause. |
| TRR-03 | Draft | Safe participation | Do not require pursuing another person or exposing a live opponent marker. Keep closed or restricted areas out of play and let an athlete stop without having to complete the loop. |
| TRR-04 | Design | Overlap | Transfer only the intersection of a valid new claim and older holdings. Keep all unaffected parts with their previous owners. Shared borders with zero area do not transfer territory. |
| TRR-05 | Draft | Same owner | Merge a new area with the athlete’s existing land. Count overlapping personal area once. Do not give extra area or rewards for replaying the same activity. |
| TRR-06 | Draft | Simultaneous claims | Use the server’s acceptance sequence to order valid claims. A late offline claim takes its place when accepted. An athlete cannot move ahead by changing a device clock. |
| TRR-07 | Design | Reversal | If a claim is invalidated, remove its effect and replay the remaining valid claims in order. Respect later transfers. Never restore land by blindly adding back the entire revoked shape. |
| TRR-08 | Draft | Published map | Show ownership and area at the permitted zone level. Hide private raw samples, exact times and personal start or finish data. Use the same area calculation for display and ranking. |

**Example**  
A owns 10,000 m². B claims 4,000 m², including 1,000 m² of A’s land. A keeps 9,000 m². B owns 4,000 m². The combined owned area is 13,000 m², counting the overlap once.

### SAF. Private check-ins and service limits

**BR-48.** A movement anomaly can prompt an athlete to respond. It cannot establish an emergency, a false alarm, a diagnosis or a cheating decision.

| Rule | Basis | Situation | Outcome |
| --- | --- | --- | --- |
| SAF-01 | Design | Opt-in | Run check-ins only during supported active recordings with the athlete’s permission. Explain the foreground limitation and provide a way to turn the feature off. |
| SAF-02 | Draft | Trigger | Use a sustained unexpected stop with usable sensor evidence. Suppress prompts during an intentional pause or after finishing. Poor GPS on its own is insufficient. |
| SAF-03 | Design | Explicit response | Record “I’m okay” only when the athlete selects it. Close that prompt and avoid repeated alerts for the same stop. Do not treat this answer as proof of later safety. |
| SAF-04 | Design | Call action | On explicit request, open the phone’s emergency calling interface for confirmation. Record “call requested” only. Do not infer that a call connected or that assistance was dispatched. |
| SAF-05 | Design | No response | A timeout, app interruption or dismissed unanswered prompt stays unresolved. Keep a follow-up visible. Never silently label it safe or automatically place a call after a timeout. |
| SAF-06 | Draft | Unavailable action | If the dialer cannot open, tell the athlete promptly. Keep the check-in accessible. A failed call action must not create a successful call record. |
| SAF-07 | Design | Offline records | Save the check-in and any response under its original owner. Retry without duplicate events after reconnecting. Turning off future prompts must not erase an earlier unresolved event. |
| SAF-08 | Draft | Privacy | Only the athlete may inspect personal check-ins. Exclude them from feeds, coaching views, leaderboards, AI input and normal diagnostic logs. Use simulated call actions during classroom tests. |

**Example**  
The phone closes while “Are you okay?” is still visible. On recovery the event shows no response. The athlete can review it. No call completion or safety outcome is assumed.

### AIX. AI summaries and data boundaries

**BR-25, BR-38 and BR-39.** A summary explains what the athlete’s records show. It cannot decide verification, eligibility, health status, discipline or rewards.

| Rule | Basis | Situation | Outcome |
| --- | --- | --- | --- |
| AIX-01 | Core | Request | Authenticate the viewer on the server. Derive the owner from the authorized session. Use the same sport, time window and eligible records as the four dashboard charts. |
| AIX-02 | Core | Inputs | Prepare facts with identifiers, values, time periods and units. The AI service receives only what the summary needs. Omit names, routes, exact locations, posts, check-ins and evidence. |
| AIX-03 | Design | Selection | Let the model choose from supplied fact identifiers. Reject missing, repeated or unknown identifiers and extra unsupported text. The server formats the actual figures. |
| AIX-04 | Core | No records | With no eligible activity, show a first-activity prompt. Treat a missing comparison period or undefined pace as unavailable. Never report 100% improvement over a missing baseline. |
| AIX-05 | Core | Failure | If the AI service is offline, times out or returns invalid content, display a factual summary built from the same totals. Keep charts, results and recording usable. |
| AIX-06 | Draft | Changed data | Discard a response for a different profile or previous filter. After a decision changes the underlying results, invalidate the old summary and recompute it for the current viewer. |
| AIX-07 | Draft | Operational record | Count the request, validation outcome and fallback without copying sensitive payloads into logs. Keep provider credentials on the server and restrict access to incident details. |

**Example**  
The model describes a 10 km week but the verified records total 8 km. Reject the unsupported output. Render the actual 8 km total from the server. The chart and awards remain unchanged.

### OPS. Access checks and release evidence

**BR-25, BR-28 and BR-40 to BR-42.** A planned test is a question to answer. A passed test requires a recorded outcome tied to the release under review.

| Rule | Basis | Situation | Outcome |
| --- | --- | --- | --- |
| OPS-01 | Core | Protected actions | Require authenticated access and row-level security on every application table. Verify denial for an unrelated account on reads and writes. Check role changes, media files and subscriptions separately. |
| OPS-02 | Core | Continuous integration | Run the reviewed commit through CI with at least ten passing automated tests. Link the result, commit and test summary. An older green run cannot establish that the new build passed. |
| OPS-03 | Core | Lighthouse | Save a Lighthouse report for a representative web page. Include date, page, tested revision and device conditions. Do not invent a required score. |
| OPS-04 | Core | Error tracking | Trigger a controlled failure. Link its trace to a redacted log event by request reference. Omit credentials, raw locations and personal messages from both records. |
| OPS-05 | Core | Availability | Monitor a service health endpoint. Retain evidence of an outage signal and recovery. A web page opening on one laptop alone cannot establish ongoing availability. |
| OPS-06 | Core | Desk simulation | Show normal movement, weak GPS, a pause and a connection event using marked simulated inputs. Keep the demonstration separate from production awards and emergency calls. |
| OPS-07 | Core | Outdoor demonstration | Use a real phone outdoors. Show GPS, acceleration and rotation, capture and submit an activity with a photo, then locate the same result in web history. Record any missing capability honestly. |
| OPS-08 | Draft | Shared devices | On account change, remove the old session’s live subscription and device delivery association before registering the next account. Keep unsynced records accessible only to their original owner. |

**Example**  
The tests pass but the team has no Lighthouse report or phone recording. K7 still lacks the report. The required outdoor demonstration is also outstanding. Keep both checks open until evidence exists.

## Related documents

[Workflow](01-workflow.md), [Analysis and tests](03-analysis.md), [Database design](04-database.md) and [Interface guide](05-ui.md)
