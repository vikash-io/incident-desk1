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

  test("allowedActions lists only the next valid step for the user", () => {
    expect(allowedActions(user("responder", "owner"), incident)).toEqual(
      expect.arrayContaining(["investigate", "note", "edit"])
    );
    expect(allowedActions(user("responder", "owner"), incident)).not.toContain("resolve");
    expect(allowedActions(user("viewer"), incident)).toEqual([]);
    expect(allowedActions(user("admin"), incident)).toEqual(expect.arrayContaining(["assign", "delete"]));
  });
});
