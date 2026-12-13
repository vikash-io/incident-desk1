const mongoose = require("mongoose");
const { SEVERITIES, STATUSES, CATEGORIES } = require("../config/constants");

const { ObjectId } = mongoose.Schema.Types;

// One entry in the incident's activity history. Embedded because it is always
// read with its incident, belongs to exactly one incident, and stays small.
const activitySchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["created", "status_change", "note", "assignment", "update"],
      required: true,
    },
    from: String,
    to: String,
    message: { type: String, maxlength: 2000 },
    actor: { type: ObjectId, ref: "User" },
    at: { type: Date, default: Date.now },
  },
  { _id: true }
);

const incidentSchema = new mongoose.Schema(
  {
    number: { type: Number, unique: true, sparse: true },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    // Not an enum in the schema so incidents created before this list existed stay valid;
    // new input is validated against CATEGORIES by the request validator.
    category: { type: String, required: true, trim: true, default: CATEGORIES[0] },
    severity: { type: String, enum: SEVERITIES, default: "Medium" },
    status: { type: String, enum: STATUSES, default: "Open" },
    reporter: { type: ObjectId, ref: "User" },
    assignee: { type: ObjectId, ref: "User", default: null },
    acknowledgedAt: Date,
    resolvedAt: Date,
    resolutionNotes: { type: String, trim: true, maxlength: 5000 },
    activity: { type: [activitySchema], default: [] },
  },
  { timestamps: true }
);

incidentSchema.index({ status: 1, severity: 1 });
incidentSchema.index({ assignee: 1, status: 1 });
incidentSchema.index({ createdAt: -1 });

incidentSchema.virtual("code").get(function code() {
  return this.number ? `INC-${String(this.number).padStart(4, "0")}` : null;
});

incidentSchema.set("toJSON", {
  virtuals: true,
  transform(_doc, ret) {
    delete ret.__v;
    delete ret.id;
    return ret;
  },
});

module.exports = mongoose.model("Incident", incidentSchema);
