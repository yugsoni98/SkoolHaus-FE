import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, api, errorMessage, setAccessToken } from "./client";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("talking to the API", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    setAccessToken(null);
  });

  it("sends the access token and the school, and reads JSON", async () => {
    const fetch = vi.fn().mockResolvedValue(json(200, { ok: true }));
    vi.stubGlobal("fetch", fetch);
    setAccessToken("tok-123", 900);
    expect(await api.get("/me", { a: 1 }, { school: "school-1" })).toEqual({ ok: true });
    const [url, init] = fetch.mock.calls[0];
    expect(String(url)).toContain("/me?a=1");
    const headers = new Headers(init.headers);
    expect(headers.get("Authorization")).toBe("Bearer tok-123");
    expect(headers.get("X-School-Id")).toBe("school-1");
    expect(init.credentials).toBe("include");
  });

  it("turns the API's error shape into an ApiError people can read", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        json(409, { error: { code: "people.possible_duplicate", message: "This looks like a pupil already on record", details: { matches: [1] }, request_id: "r1" } }),
      ),
    );
    const err = (await api.post("/people/students", {}, { auth: false }).catch((e: unknown) => e)) as ApiError;
    expect(err).toBeInstanceOf(ApiError);
    expect([err.status, err.code, err.requestId]).toEqual([409, "people.possible_duplicate", "r1"]);
    expect(err.details).toEqual({ matches: [1] });
    expect(errorMessage(err)).toBe("This looks like a pupil already on record");
  });

  it("gives a plain fallback for errors with no message", () => {
    expect(errorMessage(undefined)).toBe("Something went wrong. Please try again.");
    expect(errorMessage(new Error("Network down"))).toBe("Network down");
    expect(errorMessage("odd", "Couldn't save")).toBe("Couldn't save");
  });
});
