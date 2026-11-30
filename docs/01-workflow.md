# PaceClub: Workflow (Build 1, Steps 4 to 6)

## What and why

PaceClub is a running, walking and cycling club app. Athletes pick a route, record an activity with their phone's GPS and motion sensors, and submit it. The system verifies the activity and updates XP and the leaderboard. Suspicious activities are flagged, and the athlete can appeal to a moderator.

There are two modes. **Solo** can record offline and sync later. **Competitive** has an opponent, so it needs a live connection to keep results fair. Athletes are on the move, so the main connection is mobile data (4G/5G).

## Workflow diagram

Swimlane: `img/01-swimlane.png`

![Swimlane](img/01-swimlane.png)

Software Architecture: `img/02-software-architecture.png`

![Software architecture](img/02-software-architecture.png)

Mobile Sensor Network Architecture: `img/03-network-architecture.png`

![Network architecture](img/03-network-architecture.png)


## Step-by-step narrative

| Step | What | How | Why |
|---|---|---|---|
| 1. Register and set up | Athlete registers, signs in, sets a profile and joins a house | Authenticated account with role-based access (Athlete, Admin) | Each action is tied to a role and a team |
| 2. Choose a route and mode | Athlete picks an Admin-published route, or creates their own, and picks Solo or Competitive | Own routes need defined start and end points, are checked against limits, and are approved by an Admin | Predetermined routes keep results comparable; own routes add variety under control |
| 3. Record the activity | The phone records the route and movement | GPS/GNSS plus motion sensors, auto-saved on the phone every few seconds | GPS works without internet, so no data is lost when the signal drops |
| 4. Submit or sync | The recorded data goes to the server | Competitive: live upload. Solo: saved locally, then batch-synced when data returns | Competitive needs live data to be governed fairly; batching a race would be hard to govern |
| 5. Verify | The server checks the activity | Distance, pace, route consistency and anomalies | Stops cheating and keeps the leaderboard fair |
| 6. Result or flag | Passed: XP, results and leaderboard update. Failed: flagged, not counted, athlete notified | Notification to the athlete | A flagged activity should not affect rankings until resolved |
| 7. Appeal | Athlete appeals a flag | A moderator reviews the appeal; if approved the activity is marked Verified, otherwise it is rejected and excluded | Gives athletes a fair chance to correct false flags |
| 8. Disconnect during Competitive | A warning is issued when the athlete fails to reconnect within 15 seconds | If reconnected within 15 seconds, the match continues. If reconnection fails, increment the warning count. The athlete may continue with up to 3 warnings. Receiving the 4th warning results in immediate forfeiture. | Maintains competitive fairness by penalizing repeated connection interruptions. |

## Business policies

1. Predetermined routes come first. User-created routes need defined start and end points, must stay within limits, and need Admin approval. Admin-created routes are approved automatically.
2. GPS/GNSS recording runs on the device without internet. Accuracy is lower without Wi-Fi or assisted data.
3. Submitting data to the database needs internet.
4. Solo activities may be recorded offline and batch-synced. Sync applies to Solo only.
5. Competitive activities need a live connection, with no batching.
6. In Competitive, a disconnect starts a 15-second reconnect countdown. If the athlete reconnects within 15 seconds, the match continues. Otherwise, one warning is added.
7. Competitive participants may accumulate up to 3 warnings. Upon receiving the 4th warning, the participant is immediately forfeited.
8. Flagged activities do not count until an appeal is approved.

## Processes, subprocesses and transactions

| Process | Subprocesses |
|---|---|
| Account and profile | Register, sign in, set profile, join house |
| Route management | Publish predetermined route, create own route, check limits, Admin review, publish or reject |
| Activity recording | Choose route and mode, request sensor access, start, record, auto-save |
| Submission and sync | Live upload (Competitive), save and batch sync (Solo), retry on failure |
| Verification | Validate data, mark Verified or Flagged, update XP and leaderboard |
| Appeal and moderation | Monitor flags, review flagged activity, approve or reject and exclude, notify |
| Competition | Match opponent, monitor connection, detect disconnection, start 15-second countdown, increment warning count, forfeit upon 4th warning |
| Reporting | Progress, leaderboard, analytics, export, audit |

**Transactions:** activity submission, route approval, appeal decision, match result (win, loss or forfeit).

## States of the main item (Activity)

| State | Meaning |
|---|---|
| Recording | In progress on the device |
| Recorded (Pending sync) | Saved on the phone with no internet (Solo only) |
| Submitted | Received by the server, waiting for checks |
| Verified | Passed checks (or appeal approved); counts for XP and leaderboard |
| Flagged | Failed checks; not counted yet; athlete notified |
| Appealed | Athlete appealed; moderator is reviewing |
| Excluded | Appeal rejected; final |
| Forfeited | Competitive only: triggered immediately upon receiving the 4th warning after failed 15-second reconnection attempts |

Route states: Draft, Pending approval, Approved, Rejected.

## Mobile sensors (network architecture)

| Sensor | Purpose | Run | Walk | Cycle |
|---|---|---|---|---|
| GPS/GNSS | Location, route, speed, distance | Yes | Yes | Yes |
| Accelerometer | Movement detection | Yes | Yes | Yes |
| Gyroscope | Device rotation | Yes | Yes | Yes |
| Step Counter (Pedometer) | Step count | Yes | Yes | No |
| Magnetometer | Orientation / heading | Yes | Yes | Yes |

Flow: sensors, GPS processing and motion processing, sensor data integration, activity processing and verification, activity results. The data then goes over mobile data to the cloud-hosted server.