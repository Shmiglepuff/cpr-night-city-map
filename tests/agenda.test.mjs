import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cleanEvent,
  normalizeList,
  publicEvents,
  filterEvents,
  slot,
  atMinute,
  minuteAt,
  reminders,
  reminderKey,
} from "../scripts/state/agenda.js";
const source = {
  id: "aB01cd23EF45gh67",
  title: "Drop",
  kind: "deadline",
  at: "2080-02-29T00:05",
  lead: 15,
  shared: false,
};
const e = cleanEvent(source),
  at = atMinute(e);
test("calendar dates use campaign minutes even across leap day and time zones", () => {
  assert.equal(slot(new Date((at - 15) * 60000)), "2080-02-28T23:50");
  assert.equal(minuteAt(new Date(at * 60000 + 59000)), at);
  for (const date of [
    "2079-02-29T01:00",
    "2080-02-29T24:00",
    "2080-02-29T24:30",
    "2080-02-29T06:00Z",
    "2080-02-29T02:61",
    "",
  ])
    assert.equal(cleanEvent({ ...source, at: date }), null);
});
test("private by default with no implicit or extra fields in the public agenda", () => {
  const shared = { ...source, id: "bB01cd23EF45gh67", shared: true };
  const list = [source, { ...source, shared: "true" }, { ...shared, secret: "never" }];
  assert.deepEqual(publicEvents(list), [cleanEvent(shared)]);
  assert.ok(!JSON.stringify(publicEvents(list)).includes("never"));
  for (const bad of [{ id: '"test' }, { title: "  " }, { lead: 1 }, { kind: "other" }])
    assert.equal(cleanEvent({ ...e, ...bad }), null);
  assert.deepEqual(normalizeList([null, e, e]), [e]);
});
test("scheduled, missed, completed and past non-deadlines appear in the intended views", () => {
  const all = [e, { ...e, kind: "meeting" }, { ...e, kind: "event" }, { ...e, done: true }];
  assert.equal(filterEvents(all, "day", "2080-02-29", at + 10).length, 4);
  assert.equal(filterEvents(all, "next", "", at).length, 3);
  assert.deepEqual(filterEvents(all, "late", "", at + 1), [e]);
  assert.equal(filterEvents(all, "late", "", at).length, 0);
});
test("warn ahead and at time, once per event even with a long jump and reconnect", () => {
  const r = (start, end, seen = {}) => reminders([e], start, end, seen).map((n) => n.stage);
  assert.deepEqual(r(at - 90, at - 16), []);
  assert.deepEqual(r(at - 90, at - 15), [15]);
  assert.deepEqual(r(at - 11, at - 10, { [reminderKey(e)]: 15 }), []);
  assert.deepEqual(r(at - 10, at, { [reminderKey(e)]: 15 }), ["due"]);
  assert.deepEqual(r(at - 90, at + 80), ["due"]);
  assert.deepEqual(r(at, at), ["due"]);
  assert.deepEqual(r(at, at, { [reminderKey(e)]: "due" }), []);
  assert.deepEqual(r(at - 90, at + 80, { [reminderKey(e)]: "due" }), []);
  assert.deepEqual(r(at, at - 5), []);
  assert.deepEqual(r(at + 20, at + 80), []);
});
test("disabled or completed entries never alert and rescheduling re-arms a reminder", () => {
  const moved = { ...e, at: "2080-02-29T01:05" };
  const arr = [moved, { ...e, lead: -1 }, { ...e, done: true }];
  assert.deepEqual(reminders(arr, at - 40, at + 46, { [reminderKey(e)]: "due" }), [
    { event: moved, stage: 15 },
  ]);
  assert.deepEqual(reminders([{ ...e, lead: 0 }], at - 15, at - 1, {}), []);
  assert.equal(reminders([{ ...e, lead: 0 }], at - 1, at, {})[0].stage, "due");
});
