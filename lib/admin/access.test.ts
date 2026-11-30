import { describe, expect, it } from "vitest";
import { isListedAdmin, parseAdminEmails } from "./access";

describe("admin emails", () => {
  it("reads a comma-separated list and ignores blanks", () => {
    expect(parseAdminEmails(" Owner@Shop.example , , second@shop.example ")).toEqual([
      "owner@shop.example",
      "second@shop.example",
    ]);
  });

  it("ignores tokens that are not email addresses", () => {
    expect(parseAdminEmails("not-an-email, owner@shop.example, user id")).toEqual(["owner@shop.example"]);
  });

  it("matches the owner regardless of case", () => {
    expect(isListedAdmin("Owner@Shop.example", "owner@shop.example")).toBe(true);
    expect(isListedAdmin("guest@shop.example", "owner@shop.example")).toBe(false);
    expect(isListedAdmin(null, "owner@shop.example")).toBe(false);
    expect(isListedAdmin("owner@shop.example", "")).toBe(false);
  });
});
