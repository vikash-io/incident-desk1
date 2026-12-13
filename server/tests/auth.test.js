const { startDb, stopDb, clearDb, api, createUsers } = require("./setup");

beforeAll(startDb);
afterAll(stopDb);
afterEach(clearDb);

describe("health and error handling", () => {
  test("GET /api/health reports the database as connected", async () => {
    const res = await api().get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.data.database).toBe("connected");
  });

  test("unknown routes return a JSON 404, not HTML", async () => {
    const res = await api().put("/api/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.headers["content-type"]).toMatch(/application\/json/);
    expect(res.body).toMatchObject({ success: false, error: { code: "NOT_FOUND" } });
  });

  test("malformed JSON bodies return a JSON 400", async () => {
    const res = await api().post("/api/auth/login").set("Content-Type", "application/json").send("{bad json");
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/not valid JSON/);
  });
});

describe("registration and login", () => {
  const body = { name: "Priya", email: "Priya@Example.com", password: "password123" };

  test("register creates a responder and never returns the password", async () => {
    const res = await api().post("/api/auth/register").send(body);
    expect(res.status).toBe(201);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user).toMatchObject({ email: "priya@example.com", role: "responder" });
    expect(res.body.data.user.password).toBeUndefined();
  });

  test("register ignores a role sent by the client", async () => {
    const res = await api().post("/api/auth/register").send({ ...body, role: "admin" });
    expect(res.body.data.user.role).toBe("responder");
  });

  test("duplicate email returns 409", async () => {
    await api().post("/api/auth/register").send(body);
    const res = await api().post("/api/auth/register").send(body);
    expect(res.status).toBe(409);
  });

  test("invalid input returns 400 with field details", async () => {
    const res = await api().post("/api/auth/register").send({ name: "P", email: "nope", password: "short" });
    expect(res.status).toBe(400);
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(["name", "email", "password"]));
  });

  test("login works with the right password and fails with the same message otherwise", async () => {
    await api().post("/api/auth/register").send(body);
    const ok = await api().post("/api/auth/login").send({ email: body.email, password: body.password });
    expect(ok.status).toBe(200);
    expect(ok.body.data.token).toBeTruthy();

    const wrongPassword = await api().post("/api/auth/login").send({ email: body.email, password: "wrongpass1" });
    const unknownEmail = await api().post("/api/auth/login").send({ email: "nobody@x.com", password: "wrongpass1" });
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error.message).toBe(unknownEmail.body.error.message);
  });

  test("protected routes need a valid token", async () => {
    expect((await api().get("/api/auth/me")).status).toBe(401);
    expect((await api().get("/api/auth/me").set("Authorization", "Bearer garbage")).status).toBe(401);
  });
});

describe("user management", () => {
  test("only admins can change roles, and not their own", async () => {
    const u = await createUsers();
    const target = u.viewer.user._id;

    const asManager = await api().patch(`/api/users/${target}`).set(u.manager.auth).send({ role: "responder" });
    expect(asManager.status).toBe(403);

    const asAdmin = await api().patch(`/api/users/${target}`).set(u.admin.auth).send({ role: "responder" });
    expect(asAdmin.status).toBe(200);
    expect(asAdmin.body.data.role).toBe("responder");

    const self = await api().patch(`/api/users/${u.admin.user._id}`).set(u.admin.auth).send({ role: "viewer" });
    expect(self.status).toBe(400);
  });

  test("disabled users can no longer use their token", async () => {
    const u = await createUsers();
    await api().patch(`/api/users/${u.responder.user._id}`).set(u.admin.auth).send({ isActive: false });
    const res = await api().get("/api/auth/me").set(u.responder.auth);
    expect(res.status).toBe(401);
  });

  test("responders cannot list users", async () => {
    const u = await createUsers();
    expect((await api().get("/api/users").set(u.responder.auth)).status).toBe(403);
    expect((await api().get("/api/users?assignable=true").set(u.manager.auth)).status).toBe(200);
  });
});
