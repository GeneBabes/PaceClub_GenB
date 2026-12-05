# PaceClub | System Analysis

Step 6

## 1. Analysis of Must Requirements

Based on the final `02-requirements-revised.md`. The following analysis covers all 22 Must requirements across the eight workflow steps.

| ID | Step | Who does it | What the app does | What can go wrong / expected response |
| --- | --- | --- | --- | --- |
| BR-01 | 1 | Athlete, Admin, Moderator | Authenticates users, maintains sessions and enforces role-based access on mobile and web. | Invalid credentials or expired session: reject access and prompt sign-in. Unauthorized role: deny the operation. |
| BR-02 | 2 | Athlete | Accepts custom route start and end points, validates permitted limits and saves valid routes as Pending. | Missing points or route outside limits: request correction before submission. |
| BR-03 | 2 | Admin | Reviews pending routes, publishes approved routes on the map and notifies athletes of rejection. | Invalid route or failed review update: keep route unpublished and allow review retry. |
| BR-04 | 2 | Admin | Creates predetermined routes and automatically approves valid admin-created routes. | Invalid route or failed save: prevent publication and show an error. |
| BR-05 | 2 | Athlete | Allows selection of an approved route and Solo or Competitive mode. | Route no longer approved or mode not selected: prevent progression until corrected. |
| BR-06 | 2 | Admin | Provides web tools for managing challenges and ranking rules. | Unauthorized changes or invalid rule values: reject update and retain existing rules. |
| BR-07 | 3 | Athlete, Mobile app | Requests location permission before recording. | Permission denied: explain how to enable it and prevent activity start. |
| BR-08 | 4 | Athlete, Mobile app | Records walking, running or cycling; captures route, distance, duration, pace, steps and cadence where supported. | Sensor unavailable or invalid reading: identify unavailable measurements rather than inventing values. |
| BR-09 | 4 | Mobile app | Records GPS data offline; uses accelerometer/pedometer fallback when GPS is weak or lost and marks reduced accuracy. | GPS unavailable and fallback unsupported: mark data unavailable or incomplete; do not fabricate GPS coordinates. |
| BR-10 | 4 | Mobile app | Auto-saves activity locally, restores the last saved state after interruption and retains unsynced records. | Crash or storage failure: restore available saved data and report any recovery failure. |
| BR-11 | 4 | Athlete, Mobile app, Backend | Matches Competitive opponents and uploads activity data live; batch sync is restricted to Solo mode. | No opponent or live connection: do not start Competitive recording; connection loss during activity follows BR-12/13. |
| BR-12 | 4 | Mobile app, Backend | Adds one warning per connection loss and starts a 15-second reconnect countdown; resumes within the deadline and within three warnings. | Late reconnection or fourth warning: apply forfeiture under BR-13. |
| BR-13 | 4 | Backend, Mobile app | Forfeits activities that exceed three warnings or fail to reconnect within 15 seconds; excludes them and notifies the athlete. | Client/server status mismatch: use authoritative backend status and refresh the displayed result. |
| BR-14 | 5 | Athlete, Mobile app | Finishes and submits activity; queues Solo activity for batch sync when internet is available. | Upload fails: retain pending data and retry without creating duplicate records. |
| BR-15 | 5 | Backend | Receives live Competitive or queued Solo data, stores activity records and preserves status. | Duplicate or incomplete submission: prevent duplicate records and reject or hold incomplete data for retry. |
| BR-16 | 5 | Backend | Checks distance, pace, route consistency and anomalies, then assigns Verified or Flagged status. | Suspicious or insufficient data: flag for review under defined validation rules; do not award credit while flagged. |
| BR-17 | 6 | Backend | Updates XP, results and leaderboard only for Verified activities. | Duplicate processing or incorrect status: prevent duplicate XP and exclude Flagged or forfeited records. |
| BR-18 | 6 | Athlete, Mobile app, Web portal | Displays results, activity history, latest status and verified leaderboard rankings. | Stale data or network error: indicate unavailable or outdated information and allow refresh. |
| BR-19 | 6 | Backend, Mobile app | Notifies affected athletes of flagged activities and excludes those activities until cleared. | Notification delivery fails: retain the flag and make its status accessible in the app. |
| BR-21 | 7 | Athlete | Accepts appeals for the athlete's own flagged activity through the web form and displays review status. | Wrong owner, non-flagged activity or incomplete form: reject submission and explain the reason. |
| BR-22 | 7 | Moderator | Displays flagged activities and appeals for authorized review; accepts approval or rejection. | Unauthorized reviewer or conflicting decision: deny the change and retain the valid decision. |
| BR-23 | 8 | Moderator, Backend, Athlete | Applies the appeal decision and displays updated results; approval verifies activity and updates XP/ranking, rejection retains exclusion and notifies athlete. | Failed or repeated decision processing: retry safely without duplicate rewards or inconsistent status. |

BR-20 (push notifications) remains Should and is not counted among the Must requirements. Required flag, forfeiture and appeal notifications can be made available in-app even if push delivery is unavailable.

## 2. User Roles and Access Permissions

| Role / component | Can see | Can do | Restrictions |
| --- | --- | --- | --- |
| Athlete | Approved routes, challenges, own profile, activities, results, notifications and appeals; verified leaderboard | Sign in, create custom routes, select mode, record and submit activities, view results, submit own flagged-activity appeals | Cannot approve routes, change ranking rules, review appeals, directly change XP or access another athlete's private records. |
| Admin | Route submissions, route details, challenges and ranking rules | Approve/reject custom routes, create predetermined routes, publish approved routes, manage challenges and rules via web | Cannot bypass verification or review appeals solely by holding the Admin role. |
| Moderator | Flagged activities, associated evidence and appeals required for review | Review and approve/reject appeals | Cannot alter challenge rules, publish routes or manually award XP solely by holding the Moderator role. |
| Backend (system component) | Authorized records needed for processing | Store submissions, verify activity, enforce connection rules, update XP and rankings, apply appeal decisions and create notifications | Performs only authorized operations; privileged credentials must not be exposed to clients. |

Access is enforced on the backend, not just by hiding interface buttons. Athletes access their own private records; approved route information and verified rankings are shared as required. Unauthenticated users cannot access protected functions. These least-privilege boundaries are proposed implementation details consistent with BR-01, BR-06, BR-21 and BR-22.

## 3. Data to Store

The following is a proposed logical data design, not a claim about the current physical database schema. IDs link related records; sensitive location and review data require restricted access.

| Data item | Main fields | Related requirements |
| --- | --- | --- |
| Users / profiles | user_id, display_name, role, created_at | BR-01 |
| Routes | route_id, creator_id, route_name, start_point, end_point, route_geometry, distance, status, reviewed_by, rejection_reason, created_at, reviewed_at | BR-02–05 |
| Challenges | challenge_id, title, rules_id, start_at, end_at, status, created_by | BR-06 |
| Ranking rules | rules_id, rule_version, XP/scoring parameters, updated_by, effective_at | BR-06, BR-17 |
| Activities | activity_id, athlete_id, route_id, mode, activity_type, started_at, ended_at, duration, distance, pace, steps, cadence, accuracy_status, activity_status, submitted_at | BR-05, BR-08–19, BR-23 |
| Activity samples | sample_id, activity_id, recorded_at, latitude, longitude, GPS_accuracy, motion_measurement, source | BR-08–10, BR-16 |
| Competitive matches | match_id, athlete_ids (or participant records), route_id, match_status, started_at, ended_at | BR-11–13 |
| Connection events | event_id, match_id, athlete_id, disconnected_at, reconnect_deadline, reconnected_at, warning_number, outcome | BR-12–13 |
| Local activity / sync queue | activity_id, saved_payload, last_saved_at, sync_status, retry_count, last_error | BR-09–10, BR-14–15 |
| Verification records | verification_id, activity_id, distance_check, pace_check, route_check, anomaly_reason, decision, checked_at, rule_version | BR-16, BR-19 |
| XP transactions | transaction_id, athlete_id, activity_id, XP_amount, awarded_at | BR-17, BR-23 |
| Leaderboard | athlete_id, total_score, rank, updated_at (derived from eligible verified results) | BR-17–18, BR-23 |
| Appeals | appeal_id, activity_id, athlete_id, reason, optional_evidence_reference, appeal_status, moderator_id, decision_reason, submitted_at, reviewed_at | BR-21–23 |
| Notifications | notification_id, recipient_id, event_type, related_record_id, message, read_status, created_at | BR-03, BR-13, BR-19–20, BR-23 |

Authentication credentials and sessions are handled through the authentication service; plaintext passwords must not be stored in profile records. Local saved activity data and the synchronization queue are stored on the device until successful upload. Optional sensor measurements can be null when unsupported. Server-side validation and unique activity/reward identifiers are proposed to maintain consistent records.

## 4. Top Five Risks and Early Checks

| Risk | Possible impact | How to check early | Expected outcome |
| --- | --- | --- | --- |
| R-01: GPS inaccuracy or unavailable sensors (BR-07–09, BR-16) | Incorrect distance, pace or verification; unfair flagging. | Test walking, running and cycling on known routes using real phones; deny location permission and simulate weak GPS or unsupported sensors. Compare results with reference measurements. | Recording is blocked when location permission is denied; fallback data is marked reduced accuracy; unavailable measurements are not invented. |
| R-02: Data loss or duplicate offline synchronization (BR-10, BR-14–15) | Missing activities, duplicate submissions or incorrect XP. | Record Solo activity offline, force-close the app after auto-save, reopen, reconnect and retry the same upload. | Last saved state is recovered, queued activity syncs and only one server record is created. |
| R-03: Competitive connection failure (BR-11–13) | Unfair forfeiture or invalid competitive results. | Test no opponent, no connection at start, reconnect before 15 seconds, fail to reconnect by 15 seconds, and trigger four separate connection losses. | Valid reconnections within three warnings resume; timeout or fourth warning forfeits and excludes the activity; athlete is notified. |
| R-04: Incorrect verification, XP or appeal processing (BR-16–19, BR-21–23) | Invalid activities receive rewards or valid activities are unfairly excluded. | Submit known valid and anomalous test activities; approve and reject flagged appeals; replay the same verification or appeal update. | Verified activities alone count; approved appeals update results once; rejected appeals remain excluded. |
| R-05: Unauthorized access or location-data exposure (BR-01, BR-03, BR-06, BR-21–22) | Private data leakage or unauthorized route, rule and appeal changes. | Create test accounts for each role; attempt direct backend requests to another athlete's records and restricted actions. | Unauthorized requests fail even if the interface is bypassed; each role sees only authorized data. |

## 5. Analysis Decisions to Confirm

- Exact permitted route limits and route-validation criteria.
- GPS accuracy thresholds, acceptable fallback data and verification tolerances for each activity type.
- Matchmaking criteria, connection-loss detection and server-side countdown implementation.
- XP calculation, leaderboard scope, scoring rules and tie handling.
- Appeal evidence requirements, review time limits and retention periods for sensitive data.

These details are not specified in the final Step 5 and must be agreed before implementation or acceptance testing. The five mandatory course floor items are not identified in the supplied instructions, so their separate coverage cannot be confirmed here.

## Completion Check

- 22 Must requirements analyzed (minimum required: 8).
- All eight workflow steps represented.
- Who-can-see-or-do-what permissions defined.
- Data items and main fields identified.
- Five risks with early checks and expected outcomes documented.
- Requirement IDs and business rules retained from final Step 5.
