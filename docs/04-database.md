# PaceClub — Step 7: Database Design


## 1. Entity-relationship diagram

One ERD is shown in three views. Repeated boxes refer to the same entity. PK = primary key; FK = foreign key; UK = unique key; ? = optional. Crow’s-foot notation: two bars = exactly one; circle/bar = zero or one; circle/fork = zero or many. Selected fields are shown; the full field list follows Step 6.

### A. Accounts, routes and activities

```mermaid
erDiagram
    USERS ||--o{ ROUTES : "creates"
    USERS ||--o{ ACTIVITIES : "records"
    USERS ||--o{ NOTIFICATIONS : "receives"
    ROUTES ||--o{ ACTIVITIES : "used by"
    RANKING_RULES ||--o{ CHALLENGES : "governs"
    RANKING_RULES ||--o{ ACTIVITIES : "scores"
    CHALLENGES |o--o{ ACTIVITIES : "groups"
    USERS {
        uuid user_id PK
        string display_name
        string role
    }
    RANKING_RULES {
        uuid rules_id PK
        int rule_version
        json scoring_parameters
        json xp_parameters
    }
    ROUTES {
        uuid route_id PK
        uuid creator_id FK
        uuid reviewed_by FK "optional"
        string status
    }
    CHALLENGES {
        uuid challenge_id PK
        uuid rules_id FK
        uuid created_by FK
    }
    ACTIVITIES {
        uuid activity_id PK
        uuid athlete_id FK
        uuid route_id FK
        uuid rules_id FK
        uuid challenge_id FK "optional"
    }
    NOTIFICATIONS {
        uuid notification_id PK
        uuid recipient_id FK
        string related_type
        uuid related_record_id
    }
    classDef default fill:#E8F0F7,stroke:#52616B,color:#111827;
```

### B. Activity evidence, appeals and XP

```mermaid
erDiagram
    ACTIVITIES ||--o{ ACTIVITY_SAMPLES : "has samples"
    ACTIVITIES ||--o{ VERIFICATIONS : "has checks"
    ACTIVITIES ||--o{ APPEALS : "has appeals"
    ACTIVITIES ||--o| XP_TRANSACTIONS : "earns XP once"
    ACTIVITIES {
        uuid activity_id PK
    }
    ACTIVITY_SAMPLES {
        uuid sample_id PK
        uuid activity_id FK
        int sequence_number
    }
    VERIFICATIONS {
        uuid verification_id PK
        uuid activity_id FK
        string decision
    }
    APPEALS {
        uuid appeal_id PK
        uuid activity_id FK
        uuid athlete_id FK
        uuid moderator_id FK "optional"
    }
    XP_TRANSACTIONS {
        uuid transaction_id PK
        uuid activity_id FK, UK
        uuid athlete_id FK
    }
    classDef default fill:#E8F0F7,stroke:#52616B,color:#111827;
```

### C. Competitive matches and connection events

```mermaid
erDiagram
    USERS ||--o{ MATCH_PARTICIPANTS : "joins"
    COMPETITIVE_MATCHES ||--o{ MATCH_PARTICIPANTS : "contains"
    ACTIVITIES |o--o| MATCH_PARTICIPANTS : "linked recording"
    MATCH_PARTICIPANTS ||--o{ CONNECTION_EVENTS : "has losses"
    USERS {
        uuid user_id PK
    }
    COMPETITIVE_MATCHES {
        uuid match_id PK
        uuid route_id FK
        uuid rules_id FK
    }
    ACTIVITIES {
        uuid activity_id PK
    }
    MATCH_PARTICIPANTS {
        uuid match_id PK, FK
        uuid athlete_id PK, FK
        uuid activity_id FK, UK "optional"
    }
    CONNECTION_EVENTS {
        uuid event_id PK
        uuid match_id FK
        uuid athlete_id FK
    }
    classDef default fill:#E8F0F7,stroke:#52616B,color:#111827;
```

All creator, reviewer, athlete, moderator and recipient IDs reference USERS, including links omitted for readability. Match route/rules IDs reference ROUTES and RANKING_RULES. Activity links are optional during matching but required when Competitive recording starts.

## 2. Local and derived data

| Data location | Purpose and fields |
| --- | --- |
| Device storage | Local activity / sync queue: activity_id, owner_id, saved_payload, last_saved_at, sync_status, retry_count, last_error. Retained until confirmed upload. |
| Derived data | Leaderboard: athlete_id, scope, total_score, rank, updated_at. Calculated from eligible activities under the applicable scoring rules. |

## 3. Rules the data must follow

| Rule and requirements | Data rule |
| --- | --- |
| 1. Identity and access — BR-01, BR-06, BR-22 | Every record has a unique primary key; foreign keys must reference existing records. Roles are Athlete, Admin or Moderator. Enforce role and ownership checks on the backend; authentication credentials stay in the authentication service. |
| 2. Route approval — BR-02–05 | Custom routes start Pending. Only approved routes can be selected. Valid Admin-created routes are approved automatically. Keep the reviewer and any rejection reason; rejected routes stay unpublished. |
| 3. Rules and dates — BR-06, BR-17 | A rule change creates a new version. Activities and matches retain the rules used at their start. Challenge end time must follow start time; the challenge link on an activity is optional. |
| 4. Measurement quality — BR-08–10 | Store metres, seconds and UTC times consistently. Distances and durations cannot be negative; end time cannot precede start. Unsupported values remain null; motion estimates carry a reduced-accuracy label and no invented GPS coordinates. |
| 5. Safe synchronization — BR-10, BR-14–15 | Reuse the activity ID on retries. Make (activity_id, sequence_number) unique for samples. Preserve the owner and local queue until receipt is confirmed. Incomplete uploads remain pending and earn no credit. |
| 6. Match membership — BR-11 | The participant key is (match_id, athlete_id). Each linked activity belongs to that athlete and the same route/rules as the match. Competitive start requires matched opponents and a live connection; Solo uses no participant record. |
| 7. Connection outcomes — BR-12–13 | Each distinct loss adds one warning and a 15-second reconnect deadline. Timeout or a fourth warning sets the participant outcome to Forfeited and notifies the athlete. Late uploads cannot reverse forfeiture. |
| 8. Verification — BR-16, BR-19 | Only the backend assigns Pending, Verified or Flagged status. Keep each check and its reason/rule version. Forfeiture remains a separate match outcome, so verification cannot restore credit to a forfeited activity. |
| 9. XP and rankings — BR-17–18, BR-23 | Each activity can have at most one XP transaction; its athlete must match the activity owner. Only Verified, non-forfeited activities contribute XP or ranking scores. Repeated processing must not award credit again. |
| 10. Appeals — BR-21–23 | An athlete can appeal only their own Flagged activity; allow one pending appeal per activity. Only a Moderator records a decision. Approval updates verification and eligible credit together; rejection retains exclusion. Preserve the decision and notify the athlete. |
| 11. Notifications — BR-03, BR-13, BR-19–20, BR-23 | Each notification has one recipient. Validate its target type and ID against an existing route, activity or appeal. Keep results and notices available in-app when optional push delivery fails. |
| 12. Record integrity — BR-15, BR-21–23 | Each connection event must reference an existing participant using both match_id and athlete_id. Retain referenced activity, verification and appeal records while needed for review; do not leave orphaned references. |

Before implementation, agree route/GPS limits, scoring and tie rules, the exact reconnect-deadline boundary, appeal limits and retention periods. These values are not supplied by Step 6.
