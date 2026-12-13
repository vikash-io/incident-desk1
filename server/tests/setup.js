const mongoose = require("mongoose");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");
const app = require("../src/app");
const User = require("../src/models/User");
const { signToken } = require("../src/middleware/auth");

let mongo;

async function startDb() {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
}

async function stopDb() {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
}

async function clearDb() {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
}

/** Creates one user per role and returns { role: { user, token, auth } } */
async function createUsers() {
  const roles = ["admin", "manager", "responder", "responder2", "viewer"];
  const result = {};
  for (const key of roles) {
    const role = key === "responder2" ? "responder" : key;
    const user = await User.create({ name: `Test ${key}`, email: `${key}@test.dev`, password: "password123", role });
    const token = signToken(user);
    result[key] = { user, token, auth: { Authorization: `Bearer ${token}` } };
  }
  return result;
}

const api = () => request(app);

const validIncident = (overrides = {}) => ({
  title: "Payments API down",
  description: "Checkout requests are failing with 500 errors.",
  category: "Software",
  severity: "High",
  ...overrides,
});

module.exports = { startDb, stopDb, clearDb, createUsers, api, validIncident };
