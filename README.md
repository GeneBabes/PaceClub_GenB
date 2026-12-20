# PaceClub_GenB

## Team
Team name: GeneBabes

## Theme
PaceClub

## Roster
- Team Leader: Charles Dwayne Tejano 	
- Product & Design Lead: Dianne Pimentel
- Web Lead: John Charlie Boringot
- Mobile Lead: Donna Mazon
- Backend & Security Lead: Jonas Wally Loyola
- DevOps: Shawn Marion Subala
- Quality & Demo Lead: Sophia Mae Caccam
- Documentation and Integration Lead: Rhiane Avril Iban

# Build 1 Summary: Setup and Blueprint

**Team:** GeneBabes · **Theme:** Pace Club (mobile sensors) · **Repository:** GeneBabes/PaceClub_GenB

## Step 1: Install your tools
All eight members set up their development environment by installing Git, VS Code, Node.js, a browser with DevTools, Docker Desktop, and Expo Go on their phones, and by creating Figma and Supabase accounts. Each member verified the setup with the `git`, `node`, `npm`, and `docker` version checks and `docker run hello-world`, and posted a screenshot in our team's #member-check channel. All 8 of 8 members passed with no installation problems.

## Step 2: Learn Git and GitHub
To practice our team workflow, every member cloned the repository, created a practice branch, and added a personal profile file under `docs/team/`. Each member committed and pushed their work and opened a pull request that a teammate reviewed before it was merged into `main`, and every member also reviewed a teammate's pull request. This made branches, pull requests, and peer review our habit for all later `docs/` work.

## Step 3: Environment check (Gate 1)
Each member ran a starter web app (Next.js with TypeScript, at localhost:3000) and a starter mobile app (Expo, opened through Expo Go on a phone), and completed the DevTools warm-up. The DevOps Lead checked every member from live runs and screenshots. All 8 of 8 members passed Gate 1 with no issues, so we started the workflow step with every environment ready.

## Step 4: Describe the workflow (Gate 2)
In `docs/01-workflow.md` we described PaceClub as a running, walking, and cycling club app in which athletes pick a route, record an activity with their phone's GPS and motion sensors, and submit it. The system then verifies the activity and updates XP and the leaderboard, while suspicious activities are flagged and can be appealed to a moderator. The document includes a swimlane diagram, a software architecture diagram, and a mobile sensor network diagram. It also covers the step-by-step narrative, the business policies, the processes and transactions, and the states of the main item (Activity): Recording, Recorded, Submitted, Verified, Flagged, Appealed, Excluded, and Forfeited. It explains two modes: Solo can record offline and sync later, while Competitive needs a live connection. Our exception path is the Competitive disconnect rule, where an athlete who loses connection gets a warning and a 15-second window to return, and the fourth warning or a missed deadline forfeits the match. 

## Step 5: Write the business requirements
In `docs/02-requirements.md` we wrote 49 requirements (BR-01 to BR-49), each with a workflow step, a business rule, and a priority: 42 Must, 6 Should, and 1 Could. BR-20 (mobile push and web alerts) was promoted to Must because the course requires notifications from real events. The register covers all eight workflow steps and adds a course checklist that maps each of the five Pace Club floor items (F1 to F5), the sensor and platform constraints (S1 and S2), and the nine requirements for every app (K1 to K9) to the requirements and the evidence we will prepare. It also includes 19 sections of detailed rules and edge cases, and a list of eight open decisions (D01 to D08) that the team must confirm before implementation, such as route limits, the exact 15-second reconnect boundary, and the XP formula.

## Step 6: Do the analysis
In `docs/03-analysis.md` we analyzed all 42 Must requirements, stating for each who does it, what the app does, and what can go wrong with the expected response. We defined the access permissions for the Athlete, Admin, Moderator, and Backend roles, and listed the data to store with its main fields and related requirements. We also documented our top five risks, each with an early check and expected outcome: GPS inaccuracy or unavailable sensors, data loss or duplicate offline synchronization, Competitive connection failure, incorrect verification, XP or appeal processing, and unauthorized access or location-data exposure. The document ends with the decisions we must confirm before implementation.

## Step 7: Design the database
In `docs/04-database.md` we designed the database as an entity-relationship diagram in three views: accounts, routes and activities; activity evidence, appeals and XP; and Competitive matches and connection events. It includes users, routes, challenges, ranking rules, activities, activity samples, verifications, appeals, XP transactions, notifications, competitive matches, match participants, and connection events. We also described local device storage for offline activity and the derived leaderboard, and wrote twelve rules the data must follow, such as one XP transaction per activity, safe re-sync that reuses the activity ID, role and ownership checks on the backend, and forfeiture that a late upload cannot reverse. No tables have been created yet, as instructed.

## Step 8: Design the user interface
In `docs/05-ui.md` we documented the web screens for the main path: login, overview, activities, analytics, play, clubs, territory, community, messages, rewards, updates, GPX import, practice lab, moderation, and profile. 

## Step 9: Turn the plan into a backlog
We set up a GitHub Projects board with five columns (Backlog, Ready, In progress, In review, Done) and created one issue for each of the 42 Must requirements (BR-01 to BR-42), with its BR ID in the title. Each issue carries a label for the floor item it supports (Floor 1: GPS recording, Floor 2: photo feed, Floor 3: clubs and leaderboard, Floor 4: flag and appeal, Floor 5: analytics), or the supporting label for requirements such as sign-in, routes, operations, and quality evidence. The Should and Could requirements (BR-43 to BR-49) are not in the backlog yet and will be scheduled in Build 2 if the team decides to build them.


