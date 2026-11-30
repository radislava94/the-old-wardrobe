import { describe, expect, it } from "vitest";
import { helpRateLimited, parseHelpDraft } from "./parse";

const draft = {
  country: "mk",
  name: "Мина",
  email: "mina@example.com",
  link: "",
  message: "Сакам да прашам за една нарачка што ја чекам.",
  website: "",
};

describe("help tickets", () => {
  it("accepts a complete message and an optional shop path", () => {
    const parsed = parseHelpDraft({ ...draft, link: "/mk/listing/kaput" });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.value.link).toBe("/mk/listing/kaput");
  });

  it("drops a filled honeypot", () => {
    expect(parseHelpDraft({ ...draft, website: "https://spam.example" })).toEqual({
      ok: false,
      code: "spam",
    });
  });

  it("rejects a short message, a bad email, and a javascript link", () => {
    expect(parseHelpDraft({ ...draft, message: "кратко" })).toMatchObject({ code: "message" });
    expect(parseHelpDraft({ ...draft, email: "not-an-email" })).toMatchObject({ code: "email" });
    expect(parseHelpDraft({ ...draft, link: "javascript:alert(1)" })).toMatchObject({ code: "link" });
  });

  it("limits repeated messages from the same address", () => {
    expect(helpRateLimited(2)).toBe(false);
    expect(helpRateLimited(3)).toBe(true);
  });
});
