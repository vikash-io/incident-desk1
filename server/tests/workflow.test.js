const { canTransition, canUserTransition, allowedActions } = require("../src/services/workflow");

const user = (role, id = "u1") => ({ _id: id, role });

describe("workflow state machine", () => {
  test.each([
    ["Open", "Acknowledged"],
    ["Acknowledged", "Investigating"],
    ["Investigating", "Resolved"],
    ["Resolved", "Open"],
  ])("allows %s -> %s", (from, to) => {
    expect(canTransition(from, to)).toBe(true);
  });

  test.each([
    ["Open", "Resolved"],
    ["Open", "Investigating"],
    ["Acknowledged", "Resolved"],
    ["Investigating", "Open"],
    ["Resolved", "Investigating"],
    ["Unknown", "Open"],
    // Same-status transitions are not valid moves
    ["Open", "Open"],
    ["Acknowledged", "Acknowledged"],
    ["Investigating", "Investigating"],
    ["Resolved", "Resolved"],
    // Remaining backward steps
    ["Acknowledged", "Open"],
    ["Investigating", "Acknowledged"],
    ["Resolved", "Acknowledged"],
    ["Resolved", "Investigating"],
    ["Open", "Bogus"],
  ])("blocks %s -> %s", (from, to) => {
    expect(canTransition(from, to)).toBe(false);
  });
});

describe("workflow permissions", () => {
  const incident = { status: "Acknowledged", assignee: "owner", reporter: "reporter" };

  test("viewers can never change status", () => {
    expect(canUserTransition(user("viewer"), incident, "Investigating")).toBe(false);
  });

  test("only the assignee responder can move their incident forward", () => {
    expect(canUserTransition(user("responder", "owner"), incident, "Investigating")).toBe(true);
    expect(canUserTransition(user("responder", "other"), incident, "Investigating")).toBe(false);
  });

  test("managers and admins can move any incident", () => {
    expect(canUserTransition(user("manager"), incident, "Investigating")).toBe(true);
    expect(canUserTransition(user("admin"), incident, "Investigating")).toBe(true);
  });

  test("the reporter can reopen a resolved incident", () => {
    const resolved = { ...incident, status: "Resolved" };
    expect(canUserTransition(user("responder", "reporter"), resolved, "Open")).toBe(true);
  });

  test("a responder who is neither reporter nor assignee cannot reopen", () => {
    const resolved = { ...incident, status: "Resolved" };
    expect(canUserTransition(user("responder", "stranger"), resolved, "Open")).toBe(false);
    expect(canUserTransition(user("responder", "owner"), resolved, "Open")).toBe(true);
  });

  test("any worker may acknowledge, but viewers may not", () => {
    const open = { ...incident, status: "Open", assignee: null };
    expect(canUserTransition(user("responder", "anyone"), open, "Acknowledged")).toBe(true);
    expect(canUserTransition(user("viewer", "anyone"), open, "Acknowledged")).toBe(false);
  });

  test("allowedActions lists only the next valid step for the user", () => {
    expect(allowedActions(user("responder", "owner"), incident)).toEqual(
      expect.arrayContaining(["investigate", "note", "edit"])
    );
    expect(allowedActions(user("responder", "owner"), incident)).not.toContain("resolve");
    expect(allowedActions(user("viewer"), incident)).toEqual([]);
    expect(allowedActions(user("admin"), incident)).toEqual(expect.arrayContaining(["assign", "delete"]));
  });
});
