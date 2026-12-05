# PaceClub | Business Requirements

1. Sign in

2. Choose route and mode (Solo or Competitive)

3. Start activity

4. Walk/run/ride (activity in progress)

5. Finish and submit activity

6. View results and leaderboard

7. Submit appeal (if flagged)

8. View updated result

# Requirements register

| **ID** | **Step** | **Requirement** | **Business rule** | **Priority** |
| --- | --- | --- | --- | --- |
| BR-01 | 1 | Users sign in to the mobile app or web portal. | Access is restricted by Athlete, Admin and Moderator roles; maintain the authenticated session. | Must |
| BR-02 | 2 | Athletes create custom routes with start and end points. | Routes outside permitted limits must be edited before submission. Valid routes are saved as Pending. | Must |
| BR-03 | 2 | Admins review custom routes and publish approved routes. | Approved routes appear on the map; rejected routes are not published and the athlete is notified. | Must |
| BR-04 | 2 | Admins create and publish predetermined routes. | Admin-created routes are automatically approved. | Must |
| BR-05 | 2 | Athletes select an approved route and activity mode. | Available modes are Solo and Competitive. | Must |
| BR-06 | 2 | Admins manage challenges and rules through the web portal. | Only authorized Admins may change challenge and ranking rules. | Must |
| BR-07 | 3 | The mobile app requests location permission before recording. | If permission is denied, prompt the athlete to enable it; recording cannot start. | Must |
| BR-08 | 4 | The mobile app records walking, running or cycling activities. | Capture route, distance, duration, pace, steps and cadence where supported by device sensors. | Must |
| BR-09 | 4 | The app supports GPS recording without internet access. | Weak or lost GPS triggers accelerometer/pedometer fallback; estimated data is marked as reduced accuracy. | Must |
| BR-10 | 4 | The app automatically saves activity data locally and restores interrupted sessions. | Restore the last saved state after the app closes or crashes; unsynced data remains queued. | Must |
| BR-11 | 4 | The system matches Competitive athletes and uploads activity data live. | Competitive mode requires a matched opponent and live connection; batch upload is for Solo mode only. | Must |
| BR-12 | 4 | The system monitors Competitive connection loss and allows reconnection. | Each loss adds one warning and starts a 15-second countdown. Resume only if reconnected in time and within three warnings. | Must |
| BR-13 | 4 | The system forfeits Competitive activities that violate connection rules. | Failure to reconnect within 15 seconds or exceeding three warnings results in forfeiture; activity is not counted and athlete is notified. | Must |
| BR-14 | 5 | Athletes finish and submit their activity. | Solo activities sync in batches when internet is available; failed uploads remain queued and retry later. | Must |
| BR-15 | 5 | The backend receives and stores submitted activity data. | Accept live Competitive data or queued Solo data; preserve the activity status. | Must |
| BR-16 | 5 | The system verifies submitted activities. | Check distance, pace, route consistency and anomalies before assigning Verified or Flagged status. | Must |
| BR-17 | 6 | The system updates XP, results and leaderboard rankings. | Only Verified activities count; Flagged and forfeited activities are excluded. | Must |
| BR-18 | 6 | Athletes view results, activity history and leaderboard on mobile and web. | Display the latest available activity status and verified rankings. | Must |
| BR-19 | 6 | The system notifies athletes of flagged activities. | Flagged submissions are excluded until cleared; notify the affected athlete. | Must |
| BR-20 | 6 | The system delivers push notifications for forfeitures and appeal decisions. | Send a push notification to the affected athlete when an activity is forfeited or an appeal is decided; show the relevant result in the app. | Should |
| BR-21 | 7 | Athletes submit an appeal for a flagged activity and view review status. | An athlete may appeal their own flagged submission through the web appeal form. | Must |
| BR-22 | 7 | Moderators review flagged activities and appeals. | Only authorized Moderators may approve or reject appeals. | Must |
| BR-23 | 8 | The system applies the appeal decision and displays updated results. | Approved appeals mark the activity Verified and update XP and rankings; rejected activities remain excluded and the athlete is notified. | Must |

# Traceability check

| **Workflow step** | **Requirements** |
| --- | --- |
| 1. Sign in | BR-01 |
| 2. Choose route and mode (Solo or Competitive) | BR-02, BR-03, BR-04, BR-05, BR-06 |
| 3. Start activity | BR-07 |
| 4. Walk/run/ride (activity in progress) | BR-08, BR-09, BR-10, BR-11, BR-12, BR-13 |
| 5. Finish and submit activity | BR-14, BR-15, BR-16 |
| 6. View results and leaderboard | BR-17, BR-18, BR-19, BR-20 |
| 7. Submit appeal (if flagged) | BR-21, BR-22 |
| 8. View updated result | BR-23 |
