require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { activityFilter, changeSelection, deviceRecordings, eligibleChallenges } =
  require("../src/activity/device.ts");

const recording = (id, sync, status) => ({
  id, phase: "finished", sync, territory: status ? { status } : undefined,
});

test("phone groups keep recency order and leave active or paused sessions in the recorder", () => {
  const list = [
    { id: "live", phase: "recording", sync: "draft" },
    recording("draft", "draft"),
    { id: "paused", phase: "paused", sync: "draft" },
    recording("submitted", "synced"),
    recording("upload", "queued"),
    recording("older", "draft"),
  ];
  const groups = deviceRecordings(list);
  const ids = rows => rows.map(a => a.id);
  assert.deepEqual(ids(groups.All), ["draft", "submitted", "upload", "older"]);
  assert.deepEqual(ids(groups.Drafts), ["draft", "older"]);
  assert.deepEqual(ids(groups.Queued), ["upload"]);
  assert.deepEqual(ids(groups.Submitted), ["submitted"]);
  assert.equal(list.length,6);
});

test("an uploaded activity with an unsent claim appears in the retry queue exactly once", () => {
  const combined = recording("both", "queued", "queued");
  const pending = recording("land", "synced", "queued");
  const blocked = recording("blocked", "synced", "blocked");
  const complete = recording("done", "synced", "accepted");
  const groups = deviceRecordings([combined,pending,blocked,complete]);
  assert.deepEqual(groups.Queued, [combined,pending]);
  assert.deepEqual(groups.Submitted, [blocked,complete]);
  assert.equal(activityFilter("Queued"), "Queued");
  assert.equal(activityFilter("Drafts"), "Drafts");
  assert.equal(activityFilter("unknown"), "All");
  assert.equal(activityFilter(), "All");
});

test("a sport or club switch clears stale challenge credit, reselecting the same option preserves it", () => {
  const selected = {type:"walk",club:{id:"a"},challenge:{id:"challenge"}};
  assert.equal(changeSelection(selected,{type:"run"}).challenge,null);
  assert.equal(changeSelection(selected,{club:null}).challenge,null);
  assert.equal(changeSelection(selected,{club:{id:"b"}}).challenge,null);
  assert.deepEqual(changeSelection(selected,{type:"walk"}),selected);
  assert.deepEqual(changeSelection(selected,{club:{id:"a"}}),selected);
});

test("only open, unexpired joined challenges for the chosen sport and club are offered", () => {
  const now = Date.parse("2026-12-24T01:00:00Z");
  const open = {activity_type:"walk",status:"open",club_id:null,ends_at:"2026-12-24T01:01:00Z"};
  const club = {...open,club_id:"a"};
  const options = [open,club,{...open,activity_type:"run"},{...open,club_id:"b"},
    {...open,status:"closed"},{...open,ends_at:"2026-12-24T01:00:00Z"}];
  assert.deepEqual(eligibleChallenges("walk",null,options,now),[open]);
  assert.deepEqual(eligibleChallenges("walk",{id:"a"},options,now),[open,club]);
  assert.deepEqual(eligibleChallenges("walk",{id:"a"},options,now+60000),[]);
});
