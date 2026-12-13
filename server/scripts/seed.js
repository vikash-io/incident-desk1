/**
 * Adds demo data WITHOUT deleting anything.
 *   npm run seed                       -> creates demo users that don't exist yet
 *   npm run seed -- --incidents        -> also adds sample incidents (once) so the dashboard has data
 *   npm run seed -- --reset-passwords  -> also sets existing demo users' passwords to SEED_PASSWORD
 *
 * SEED_PASSWORD must be set in .env (at least 12 characters). There is deliberately no default,
 * so no usable password for these accounts is ever committed to the repository.
 */
const mongoose = require("mongoose");
const { env, assertRequiredEnv } = require("../src/config/env");
const User = require("../src/models/User");
const Incident = require("../src/models/Incident");
const Counter = require("../src/models/Counter");

const MIN_SEED_PASSWORD_LENGTH = 12;
const SEED_MARKER = "Seeded demo incident";

const DEMO_USERS = [
  { name: "Asha Admin", email: "admin@incidentdesk.test", role: "admin" },
  { name: "Manav Manager", email: "manager@incidentdesk.test", role: "manager" },
  { name: "Riya Responder", email: "responder@incidentdesk.test", role: "responder" },
  { name: "Ravi Responder", email: "responder2@incidentdesk.test", role: "responder" },
  { name: "Vani Viewer", email: "viewer@incidentdesk.test", role: "viewer" },
];

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const SAMPLE_INCIDENTS = [
  { title: "Checkout API returning 500 errors", category: "Software", severity: "Critical", status: "Investigating", ageH: 3, ackAfterH: 0.2 },
  { title: "Primary database CPU at 95%", category: "Database", severity: "High", status: "Acknowledged", ageH: 6, ackAfterH: 0.5 },
  { title: "VPN gateway dropping connections", category: "Network", severity: "High", status: "Open", ageH: 1 },
  { title: "Suspicious login attempts on admin panel", category: "Security", severity: "Critical", status: "Resolved", ageH: 2 * 24, ackAfterH: 0.1, resolveAfterH: 1.5 },
  { title: "Disk usage above 85% on log server", category: "Infrastructure", severity: "Medium", status: "Resolved", ageH: 4 * 24, ackAfterH: 1, resolveAfterH: 5 },
  { title: "Office printer queue stuck", category: "Hardware", severity: "Low", status: "Resolved", ageH: 6 * 24, ackAfterH: 3, resolveAfterH: 20 },
  { title: "Slow search results on dashboard", category: "Software", severity: "Medium", status: "Open", ageH: 20 },
  { title: "TLS certificate expires in 7 days", category: "Security", severity: "High", status: "Resolved", ageH: 9 * 24, ackAfterH: 0.5, resolveAfterH: 4 },
  { title: "Nightly backup job failed", category: "Infrastructure", severity: "High", status: "Resolved", ageH: 12 * 24, ackAfterH: 0.8, resolveAfterH: 3 },
  { title: "Email notifications delayed", category: "Software", severity: "Low", status: "Acknowledged", ageH: 30, ackAfterH: 6 },
];

async function seedUsers(password, resetPasswords) {
  const users = {};
  for (const demo of DEMO_USERS) {
    let user = await User.findOne({ email: demo.email });
    if (!user) {
      user = await User.create({ ...demo, password });
      console.log(`  created ${demo.role.padEnd(9)} ${demo.email}`);
    } else if (resetPasswords) {
      user.password = password; // re-hashed by the User model's pre-save hook
      await user.save();
      console.log(`  reset   ${demo.role.padEnd(9)} ${demo.email}`);
    } else {
      console.log(`  exists  ${demo.role.padEnd(9)} ${demo.email}`);
    }
    users[demo.role] = users[demo.role] || user;
  }
  users.responder2 = await User.findOne({ email: "responder2@incidentdesk.test" });
  return users;
}

async function seedIncidents(users) {
  if (await Incident.exists({ "activity.message": SEED_MARKER })) {
    console.log("  sample incidents already exist, skipping");
    return;
  }
  const responders = [users.responder, users.responder2, users.manager];

  for (const [i, s] of SAMPLE_INCIDENTS.entries()) {
    const createdAt = new Date(Date.now() - s.ageH * HOUR);
    const assignee = s.ackAfterH !== undefined ? responders[i % responders.length] : null;
    const activity = [{ type: "created", to: "Open", actor: users.manager._id, message: SEED_MARKER, at: createdAt }];
    const doc = {
      number: await Counter.next("incident"),
      title: s.title,
      description: `${s.title}. Sample incident created by the seed script for demonstration.`,
      category: s.category,
      severity: s.severity,
      status: s.status,
      reporter: users.manager._id,
      assignee: assignee?._id ?? null,
    };

    if (assignee) {
      doc.acknowledgedAt = new Date(createdAt.getTime() + s.ackAfterH * HOUR);
      activity.push({ type: "status_change", from: "Open", to: "Acknowledged", actor: assignee._id, at: doc.acknowledgedAt });
    }
    if (["Investigating", "Resolved"].includes(s.status)) {
      const at = new Date(doc.acknowledgedAt.getTime() + 10 * 60 * 1000);
      activity.push({ type: "status_change", from: "Acknowledged", to: "Investigating", actor: assignee._id, at });
      activity.push({ type: "note", actor: assignee._id, message: "Checked dashboards and logs, narrowing down the cause.", at: new Date(at.getTime() + 5 * 60 * 1000) });
    }
    if (s.status === "Resolved") {
      doc.resolvedAt = new Date(createdAt.getTime() + s.resolveAfterH * HOUR);
      doc.resolutionNotes = "Root cause identified and fixed; monitoring confirms normal behaviour.";
      activity.push({ type: "status_change", from: "Investigating", to: "Resolved", actor: assignee._id, message: doc.resolutionNotes, at: doc.resolvedAt });
    }
    doc.activity = activity;

    const incident = await Incident.create(doc);
    // Backdate timestamps so the dashboard trend and metrics look realistic
    const updatedAt = activity[activity.length - 1].at;
    // (raw collection update because Mongoose treats createdAt as immutable)
    await Incident.collection.updateOne({ _id: incident._id }, { $set: { createdAt, updatedAt } });
  }
  console.log(`  added ${SAMPLE_INCIDENTS.length} sample incidents`);
}

async function main() {
  assertRequiredEnv();
  const password = process.env.SEED_PASSWORD || "";
  if (password.length < MIN_SEED_PASSWORD_LENGTH) {
    throw new Error(
      `Set SEED_PASSWORD in server/.env (at least ${MIN_SEED_PASSWORD_LENGTH} characters) before seeding demo accounts`
    );
  }
  const resetPasswords = process.argv.includes("--reset-passwords");

  await mongoose.connect(env.mongoUri);
  console.log("Seeding demo users...");
  const users = await seedUsers(password, resetPasswords);
  if (process.argv.includes("--incidents")) {
    console.log("Seeding sample incidents...");
    await seedIncidents(users);
  }
  await mongoose.disconnect();
  console.log("Done.");
}

main().catch(async (err) => {
  console.error("Seed failed:", err.message);
  await mongoose.disconnect();
  process.exit(1);
});
