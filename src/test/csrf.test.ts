import { describe, expect, it } from "vitest";
import { isSameOrigin } from "../lib/csrf";

const ok = (h: Record<string, string>) => isSameOrigin(new Headers(h), "https://app.example/_serverFn/x");

describe("cross-site protection", () => {
  it("allows this app and blocks other sites", () => {
    expect(ok({ "sec-fetch-site": "same-origin" })).toBe(true);
    expect(ok({ "sec-fetch-site": "cross-site" })).toBe(false);
    expect(ok({ "sec-fetch-site": "same-site" })).toBe(false);
    expect(ok({ origin: "https://app.example", host: "app.example" })).toBe(true);
    expect(ok({ origin: "https://evil.example", host: "app.example" })).toBe(false);
    expect(ok({})).toBe(false);
  });
});
