const mongoose = require("mongoose");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");
const { env } = require("../src/config/env");
const { connectDB } = require("../src/config/db");
const handler = require("../api/index");

let mongo;
let prevMongoUri;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  prevMongoUri = env.mongoUri;
  env.mongoUri = mongo.getUri();
  // Reset cached serverless connection state before testing connectDB
  globalThis.__incidentDeskMongoose = { conn: null, promise: null };
});

afterAll(async () => {
  env.mongoUri = prevMongoUri;
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

describe("Vercel serverless entry point and DB connection reuse", () => {
  test("connectDB reuses a single warm MongoDB connection across concurrent and sequential calls", async () => {
    const connectSpy = vi.spyOn(mongoose, "connect");
    try {
      const [first, second] = await Promise.all([connectDB(env.mongoUri), connectDB(env.mongoUri)]);
      const third = await connectDB(env.mongoUri);

      expect(connectSpy).toHaveBeenCalledTimes(1);
      expect(first).toBe(second);
      expect(second).toBe(third);
      expect(mongoose.connection.readyState).toBe(1);
    } finally {
      connectSpy.mockRestore();
    }
  });

  test("serverless handler serves root, health, and JSON 404 routes", async () => {
    const rootRes = await request(handler).get("/");
    expect(rootRes.status).toBe(200);
    expect(rootRes.body).toEqual({ success: true, data: { name: "IncidentDesk API" } });

    const healthRes = await request(handler).get("/api/health");
    expect(healthRes.status).toBe(200);
    expect(healthRes.body).toEqual({ success: true, data: { status: "ok", database: "connected" } });

    const notFoundRes = await request(handler).get("/api/does-not-exist");
    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.headers["content-type"]).toMatch(/application\/json/);
    expect(notFoundRes.body).toMatchObject({ success: false, error: { code: "NOT_FOUND" } });
  });

  test("CORS allows https://incident-desk1.vercel.app and http://localhost:5173", async () => {
    const prodRes = await request(handler).get("/api/health").set("Origin", "https://incident-desk1.vercel.app");
    expect(prodRes.status).toBe(200);
    expect(prodRes.headers["access-control-allow-origin"]).toBe("https://incident-desk1.vercel.app");

    const localRes = await request(handler).get("/api/health").set("Origin", "http://localhost:5173");
    expect(localRes.status).toBe(200);
    expect(localRes.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
  });

  test("serverless handler enforces auth and role permissions", async () => {
    const regRes = await request(handler).post("/api/auth/register").send({
      name: "Serverless Tester",
      email: "serverless@test.dev",
      password: "password1234",
    });
    expect(regRes.status).toBe(201);
    const token = regRes.body.data.token;
    expect(token).toBeTruthy();

    const incidentsRes = await request(handler).get("/api/incidents").set("Authorization", `Bearer ${token}`);
    expect(incidentsRes.status).toBe(200);

    const usersRes = await request(handler).get("/api/users").set("Authorization", `Bearer ${token}`);
    expect(usersRes.status).toBe(403);
  });

  test("serverless handler returns 503 JSON when database connection or required env fails", async () => {
    const savedUri = env.mongoUri;
    env.mongoUri = undefined;
    try {
      const apiRes = await request(handler).get("/api/incidents");
      expect(apiRes.status).toBe(503);
      expect(apiRes.body).toEqual({
        success: false,
        error: { message: "Service temporarily unavailable", code: "SERVICE_UNAVAILABLE" },
      });

      const healthRes = await request(handler).get("/api/health");
      expect(healthRes.status).toBe(503);
      expect(healthRes.body).toEqual({
        success: false,
        data: { status: "degraded", database: "disconnected" },
      });
    } finally {
      env.mongoUri = savedUri;
    }
  });
});
