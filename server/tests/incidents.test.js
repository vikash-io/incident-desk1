const { startDb, stopDb, clearDb, api, createUsers, validIncident } = require("./setup");
const mongoose = require("mongoose");
const Incident = require("../src/models/Incident");

let u;

beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
  await clearDb();
  u = await createUsers();
});

const create = async (who = "responder", overrides) =>
  (await api().post("/api/incidents").set(u[who].auth).send(validIncident(overrides))).body.data;

const move = (id, who, status, note) =>
  api().post(`/api/incidents/${id}/status`).set(u[who].auth).send(note ? { status, note } : { status });

describe("create and read", () => {
  test("creates an incident with number, reporter from the token, and a timeline entry", async () => {
    const res = await api()
      .post("/api/incidents")
      .set(u.responder.auth)
      .send(validIncident({ reporter: u.admin.user._id.toString() }));
    expect(res.status).toBe(201);
    expect(res.body.data.code).toBe("INC-0001");
    expect(res.body.data.status).toBe("Open");
    expect(res.body.data.reporter._id).toBe(u.responder.user._id.toString());
    expect(res.body.data.activity).toHaveLength(1);
    expect(res.body.data.activity[0].type).toBe("created");
  });

  test("viewers cannot create incidents", async () => {
    const res = await api().post("/api/incidents").set(u.viewer.auth).send(validIncident());
    expect(res.status).toBe(403);
  });

  test("invalid input returns 400", async () => {
    const res = await api()
      .post("/api/incidents")
      .set(u.responder.auth)
      .send(validIncident({ severity: "Apocalyptic", title: "" }));
    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d) => d.field)).toEqual(expect.arrayContaining(["severity", "title"]));
  });

  test("malformed id returns 400 and unknown id returns 404", async () => {
    expect((await api().get("/api/incidents/abc").set(u.viewer.auth)).status).toBe(400);
    expect((await api().get("/api/incidents/000000000000000000000000").set(u.viewer.auth)).status).toBe(404);
  });

  test("list supports filters, search, priority sort and pagination", async () => {
    await create("responder", { title: "Low thing", severity: "Low" });
    await create("responder", { title: "Critical outage", severity: "Critical" });
    await create("responder", { title: "Medium issue", severity: "Medium" });

    const sorted = await api().get("/api/incidents?sort=priority").set(u.viewer.auth);
    expect(sorted.body.data.items.map((i) => i.severity)).toEqual(["Critical", "Medium", "Low"]);
    expect(sorted.body.data.items[0].activity).toBeUndefined(); // list stays lightweight

    const filtered = await api().get("/api/incidents?severity=Critical").set(u.viewer.auth);
    expect(filtered.body.data.total).toBe(1);

    const searched = await api().get("/api/incidents?q=outage").set(u.viewer.auth);
    expect(searched.body.data.items[0].title).toBe("Critical outage");

    const byNumber = await api().get("/api/incidents?q=INC-0002").set(u.viewer.auth);
    expect(byNumber.body.data.items[0].title).toBe("Critical outage");

    const paged = await api().get("/api/incidents?limit=2&page=2").set(u.viewer.auth);
    expect(paged.body.data).toMatchObject({ page: 2, totalPages: 2, total: 3 });
    expect(paged.body.data.items).toHaveLength(1);
  });

  test("search input is treated as text, not a regex", async () => {
    const res = await api().get("/api/incidents?q=(.*").set(u.viewer.auth);
    expect(res.status).toBe(200);
  });

  test("populated reporter/assignee expose name and role but never email", async () => {
    // A viewer (lowest privilege) must not be able to harvest email addresses
    const inc = await create("responder");
    await api()
      .patch(`/api/incidents/${inc._id}/assign`)
      .set(u.manager.auth)
      .send({ assigneeId: u.responder2.user._id.toString() });

    const list = await api().get("/api/incidents").set(u.viewer.auth);
    expect(list.body.data.items[0].reporter.name).toBeTruthy();
    expect(list.body.data.items[0].reporter.role).toBeTruthy();
    expect(list.body.data.items[0].reporter.email).toBeUndefined();
    expect(list.body.data.items[0].assignee.email).toBeUndefined();

    const detail = await api().get(`/api/incidents/${inc._id}`).set(u.viewer.auth);
    expect(detail.body.data.reporter.email).toBeUndefined();
    expect(detail.body.data.assignee.email).toBeUndefined();
    expect(detail.body.data.reporter).toMatchObject({ name: "Test responder", role: "responder" });
    expect(detail.body.data.assignee).toMatchObject({ name: "Test responder2", role: "responder" });
  });
});

describe("incident lifecycle", () => {
  test("full flow: acknowledge -> investigate -> resolve -> reopen, all recorded", async () => {
    const inc = await create();

    const ack = await move(inc._id, "responder2", "Acknowledged");
    expect(ack.status).toBe(200);
    expect(ack.body.data.assignee._id).toBe(u.responder2.user._id.toString());
    expect(ack.body.data.acknowledgedAt).toBeTruthy();

    expect((await move(inc._id, "responder2", "Investigating")).status).toBe(200);

    const resolved = await move(inc._id, "responder2", "Resolved", "Restarted the payment workers.");
    expect(resolved.status).toBe(200);
    expect(resolved.body.data.resolvedAt).toBeTruthy();
    expect(resolved.body.data.resolutionNotes).toBe("Restarted the payment workers.");

    const reopened = await move(inc._id, "responder", "Open", "Errors are back");
    expect(reopened.status).toBe(200);
    expect(reopened.body.data.resolvedAt).toBeUndefined();

    const types = reopened.body.data.activity.map((a) => `${a.type}:${a.to || ""}`);
    expect(types).toEqual([
      "created:Open",
      "status_change:Acknowledged",
      "status_change:Investigating",
      "status_change:Resolved",
      "status_change:Open",
    ]);
    expect(reopened.body.data.activity[4].actor.name).toBe("Test responder");
  });

  test("skipping steps is rejected with 409 INVALID_TRANSITION", async () => {
    const inc = await create();
    const res = await move(inc._id, "admin", "Resolved", "Trying to skip ahead");
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("INVALID_TRANSITION");
  });

  test("resolving requires resolution notes and reopening requires a reason", async () => {
    const inc = await create();
    await move(inc._id, "responder", "Acknowledged");
    await move(inc._id, "responder", "Investigating");
    expect((await move(inc._id, "responder", "Resolved")).status).toBe(400);
    await move(inc._id, "responder", "Resolved", "Fixed the config value.");
    expect((await move(inc._id, "responder", "Open")).status).toBe(400);
  });

  test("a responder cannot work on someone else's incident, but a manager can", async () => {
    const inc = await create();
    await move(inc._id, "responder", "Acknowledged");
    expect((await move(inc._id, "responder2", "Investigating")).status).toBe(403);
    expect((await move(inc._id, "manager", "Investigating")).status).toBe(200);
  });

  test("viewers cannot change status", async () => {
    const inc = await create();
    expect((await move(inc._id, "viewer", "Acknowledged")).status).toBe(403);
  });

  test("two simultaneous acknowledges: exactly one wins, the other gets 409", async () => {
    const inc = await create();
    const results = await Promise.all([
      move(inc._id, "responder", "Acknowledged"),
      move(inc._id, "responder2", "Acknowledged"),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);

    const saved = await Incident.findById(inc._id);
    expect(saved.activity.filter((a) => a.to === "Acknowledged")).toHaveLength(1);
  });

  test("two simultaneous resolves: exactly one wins, the other gets 409", async () => {
    const inc = await create();
    await move(inc._id, "responder", "Acknowledged");
    await move(inc._id, "responder", "Investigating");

    const results = await Promise.all([
      move(inc._id, "responder", "Resolved", "Fixed it properly."),
      move(inc._id, "manager", "Resolved", "Fixed it properly."),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);

    const saved = await Incident.findById(inc._id);
    expect(saved.status).toBe("Resolved");
    expect(saved.activity.filter((a) => a.to === "Resolved")).toHaveLength(1);
  });

  test("same-status and backward transitions are rejected with 409 INVALID_TRANSITION", async () => {
    const inc = await create();

    // Open -> Open is not a valid transition (no self-loops in the state machine)
    const same = await move(inc._id, "responder", "Open");
    expect(same.status).toBe(409);
    expect(same.body.error.code).toBe("INVALID_TRANSITION");

    await move(inc._id, "responder", "Acknowledged");
    // Acknowledged -> Open goes backwards
    const back1 = await move(inc._id, "responder", "Open", "going back");
    expect(back1.status).toBe(409);
    expect(back1.body.error.code).toBe("INVALID_TRANSITION");

    await move(inc._id, "responder", "Investigating");
    // Investigating -> Open / Acknowledged both go backwards
    expect((await move(inc._id, "responder", "Open", "going back")).status).toBe(409);
    expect((await move(inc._id, "responder", "Acknowledged")).status).toBe(409);

    await move(inc._id, "responder", "Resolved", "Fixed the config value.");
    // Resolved -> Investigating is not the reopen path
    const fwd = await move(inc._id, "responder", "Investigating");
    expect(fwd.status).toBe(409);
    expect(fwd.body.error.code).toBe("INVALID_TRANSITION");

    const saved = await Incident.findById(inc._id);
    expect(saved.status).toBe("Resolved");
  });

  test("resolving requires a substantive note: short and whitespace-only notes are rejected", async () => {
    const inc = await create();
    await move(inc._id, "responder", "Acknowledged");
    await move(inc._id, "responder", "Investigating");

    const short = await move(inc._id, "responder", "Resolved", "done");
    expect(short.status).toBe(400);
    expect(short.body.error.details[0].field).toBe("note");

    // Whitespace-only input is trimmed to empty by the schema, then rejected by the service
    const blank = await move(inc._id, "responder", "Resolved", "   ");
    expect(blank.status).toBe(400);

    const saved = await Incident.findById(inc._id);
    expect(saved.status).toBe("Investigating");

    // Exactly 10 characters meets the minimum
    const ok = await move(inc._id, "responder", "Resolved", "1234567890");
    expect(ok.status).toBe(200);
    expect(ok.body.data.resolutionNotes).toBe("1234567890");
  });

  test("reopening requires a reason of at least 5 characters", async () => {
    const inc = await create();
    await move(inc._id, "responder", "Acknowledged");
    await move(inc._id, "responder", "Investigating");
    await move(inc._id, "responder", "Resolved", "Fixed the config value.");

    const short = await move(inc._id, "responder", "Open", "no");
    expect(short.status).toBe(400);
    expect(short.body.error.details[0].field).toBe("note");

    const saved = await Incident.findById(inc._id);
    expect(saved.status).toBe("Resolved");

    // Exactly 5 characters works and clears the resolution fields
    const ok = await move(inc._id, "responder", "Open", "again");
    expect(ok.status).toBe(200);
    expect(ok.body.data.status).toBe("Open");
    expect(ok.body.data.resolvedAt).toBeUndefined();
    expect(ok.body.data.resolutionNotes).toBeUndefined();
  });

  test("a responder who is not the assignee cannot resolve", async () => {
    const inc = await create();
    await move(inc._id, "responder", "Acknowledged"); // responder auto-assigned
    await move(inc._id, "manager", "Investigating");

    const res = await move(inc._id, "responder2", "Resolved", "Trying to close it.");
    expect(res.status).toBe(403);

    const saved = await Incident.findById(inc._id);
    expect(saved.status).toBe("Investigating");
  });

  test("an unrelated responder cannot reopen a resolved incident", async () => {
    const inc = await create(); // reporter = responder
    await move(inc._id, "responder", "Acknowledged"); // assignee = responder
    await move(inc._id, "responder", "Investigating");
    await move(inc._id, "responder", "Resolved", "Fixed the config value.");

    // responder2 is neither reporter nor assignee
    const res = await move(inc._id, "responder2", "Open", "Errors are back");
    expect(res.status).toBe(403);

    const saved = await Incident.findById(inc._id);
    expect(saved.status).toBe("Resolved");
  });

  test("an unknown or missing status value is rejected with 400", async () => {
    const inc = await create();

    const unknown = await api()
      .post(`/api/incidents/${inc._id}/status`)
      .set(u.responder.auth)
      .send({ status: "Banana" });
    expect(unknown.status).toBe(400);
    expect(unknown.body.error.details.map((d) => d.field)).toContain("status");

    const missing = await api()
      .post(`/api/incidents/${inc._id}/status`)
      .set(u.responder.auth)
      .send({});
    expect(missing.status).toBe(400);
  });

  test("status changes require authentication", async () => {
    const inc = await create();
    const res = await api().post(`/api/incidents/${inc._id}/status`).send({ status: "Acknowledged" });
    expect(res.status).toBe(401);
  });

  test("acknowledging does not overwrite an existing assignee", async () => {
    const inc = await create();
    await api()
      .patch(`/api/incidents/${inc._id}/assign`)
      .set(u.manager.auth)
      .send({ assigneeId: u.responder2.user._id.toString() });

    const ack = await move(inc._id, "responder", "Acknowledged");
    expect(ack.status).toBe(200);
    expect(ack.body.data.assignee._id).toBe(u.responder2.user._id.toString());
  });
});

describe("edit, assign, notes, delete", () => {
  test("reporter can edit; changes are logged; other responders cannot edit", async () => {
    const inc = await create();
    const res = await api().patch(`/api/incidents/${inc._id}`).set(u.responder.auth).send({ severity: "Critical" });
    expect(res.status).toBe(200);
    expect(res.body.data.severity).toBe("Critical");
    expect(res.body.data.activity.at(-1).message).toMatch(/severity from "High" to "Critical"/);

    const other = await api().patch(`/api/incidents/${inc._id}`).set(u.responder2.auth).send({ severity: "Low" });
    expect(other.status).toBe(403);
  });

  test("resolved incidents cannot be edited", async () => {
    const inc = await create();
    await move(inc._id, "manager", "Acknowledged");
    await move(inc._id, "manager", "Investigating");
    await move(inc._id, "manager", "Resolved", "Fixed by rollback.");
    const res = await api().patch(`/api/incidents/${inc._id}`).set(u.manager.auth).send({ title: "New title" });
    expect(res.status).toBe(409);
  });

  test("managers can assign to workers, not to viewers; responders cannot assign", async () => {
    const inc = await create();
    const ok = await api()
      .patch(`/api/incidents/${inc._id}/assign`)
      .set(u.manager.auth)
      .send({ assigneeId: u.responder2.user._id.toString() });
    expect(ok.status).toBe(200);
    expect(ok.body.data.assignee.name).toBe("Test responder2");
    expect(ok.body.data.activity.at(-1).type).toBe("assignment");

    const toViewer = await api()
      .patch(`/api/incidents/${inc._id}/assign`)
      .set(u.manager.auth)
      .send({ assigneeId: u.viewer.user._id.toString() });
    expect(toViewer.status).toBe(400);

    const byResponder = await api()
      .patch(`/api/incidents/${inc._id}/assign`)
      .set(u.responder.auth)
      .send({ assigneeId: u.responder.user._id.toString() });
    expect(byResponder.status).toBe(403);
  });

  test("notes are added to the timeline", async () => {
    const inc = await create();
    const res = await api().post(`/api/incidents/${inc._id}/notes`).set(u.responder2.auth).send({ message: "Looking at logs" });
    expect(res.status).toBe(201);
    expect(res.body.data.activity.at(-1)).toMatchObject({ type: "note", message: "Looking at logs" });
  });

  test("only admins can delete", async () => {
    const inc = await create();
    expect((await api().delete(`/api/incidents/${inc._id}`).set(u.manager.auth)).status).toBe(403);
    expect((await api().delete(`/api/incidents/${inc._id}`).set(u.admin.auth)).status).toBe(200);
    expect(await Incident.findById(inc._id)).toBeNull();
  });
});

describe("dashboard stats", () => {
  test("counts by status and calculates MTTR from resolved incidents", async () => {
    const a = await create("responder", { severity: "Critical" });
    await create("responder", { severity: "Low" });

    // Make incident A take exactly 2 hours from report to resolution
    const created = new Date(Date.now() - 3 * 60 * 60 * 1000);
    // Raw collection update: Mongoose treats createdAt as immutable
    await Incident.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(a._id) },
      {
        $set: {
          status: "Resolved",
          createdAt: created,
          acknowledgedAt: new Date(created.getTime() + 30 * 60 * 1000),
          resolvedAt: new Date(created.getTime() + 2 * 60 * 60 * 1000),
        },
      }
    );

    const res = await api().get("/api/stats/summary?days=30&tz=Asia/Kolkata").set(u.viewer.auth);
    expect(res.status).toBe(200);
    const s = res.body.data;
    expect(s.total).toBe(2);
    expect(s.byStatus).toMatchObject({ Open: 1, Resolved: 1 });
    expect(s.criticalOpen).toBe(0);
    expect(s.mttrMs).toBe(2 * 60 * 60 * 1000);
    expect(s.mttaMs).toBe(30 * 60 * 1000);
    expect(s.trend).toHaveLength(30);
    expect(s.recentActivity.length).toBeGreaterThan(0);
  });

  test("rejects an invalid time zone", async () => {
    const res = await api().get("/api/stats/summary?tz=Not/AZone").set(u.viewer.auth);
    expect(res.status).toBe(400);
  });
});
