import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db/client";
import {
  follows,
  readerAccounts,
  readerIdentities,
  readerSessions,
  savedArticles,
  signInTokens,
} from "@/server/db/schema";
import { setFollow } from "@/server/queries/follows";
import { deleteAccount } from "@/server/queries/readers";
import { setSaved } from "@/server/queries/saved";
import { hashToken } from "@/server/services/auth/tokens";
import { createSession, validateSession } from "@/server/services/auth/sessions";
import { confirmLink, LINK_TTL_MS, prepareSignInLink } from "@/server/services/auth/sign-in-links";
import { closeTestPools, resetDb, seedFixtures } from "./helpers";

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/config/features", () => ({ readerAccountsEnabled: () => true }));
vi.mock("@/server/integrations/email", () => ({ sendSignInEmail: vi.fn(async () => {}) }));

beforeEach(resetDb);
afterEach(() => vi.unstubAllGlobals());
afterAll(closeTestPools);

const EMAIL = "reader@example.org";

/** Creates a link the way the action does and returns its raw token (from the stored row). */
async function issueLink(now = new Date()) {
  const { sendSignInEmail } = await import("@/server/integrations/email");
  const send = await prepareSignInLink({ email: EMAIL, nextPath: "/topic/x", intent: null }, now);
  expect(send).not.toBeNull();
  await send!();
  const url = vi.mocked(sendSignInEmail).mock.calls.at(-1)![1];
  return new URL(url).searchParams.get("token")!;
}

describe("emailed sign-in links (research.md R-22)", () => {
  it("is single use: two concurrent confirmations yield exactly one sign-in", async () => {
    const token = await issueLink();
    const results = await Promise.all([confirmLink(token), confirmLink(token)]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(results.find(Boolean)).toMatchObject({ created: true, nextPath: "/topic/x" });
    const [row] = await db.select().from(signInTokens);
    expect(row?.usedAt).not.toBeNull();
    // Only the hash is stored.
    expect(row?.tokenHash).toBe(hashToken(token));
  });

  it("rejects expired links", async () => {
    const issued = new Date(Date.now() - LINK_TTL_MS - 1000);
    const token = await issueLink(issued);
    expect(await confirmLink(token)).toBeNull();
  });

  it("signs an existing email in to the same account", async () => {
    const first = await confirmLink(await issueLink());
    const second = await confirmLink(await issueLink());
    expect(second?.account.id).toBe(first?.account.id);
    expect(second?.created).toBe(false);
  });

  it("limits link requests to 3 per email per hour, silently", async () => {
    for (let i = 0; i < 3; i++) {
      expect(await prepareSignInLink({ email: EMAIL, nextPath: "/", intent: null })).not.toBeNull();
    }
    expect(await prepareSignInLink({ email: EMAIL, nextPath: "/", intent: null })).toBeNull();
  });
});

describe("sessions and account deletion (FR-030)", () => {
  it("validates a session, and deleting the account cascades everywhere", async () => {
    const f = await seedFixtures();
    const account = (await confirmLink(await issueLink()))!.account;
    const token = await createSession(account.id);
    expect((await validateSession(token))?.id).toBe(account.id);
    await db
      .insert(readerIdentities)
      .values({ accountId: account.id, provider: "google", subject: "g-1" });
    await setSaved(account.id, f.published.id, true);
    await setFollow(account.id, { type: "author", id: f.author.id }, true);

    expect(await deleteAccount(account.id)).toBe(true);
    for (const table of [
      readerAccounts,
      readerIdentities,
      readerSessions,
      savedArticles,
      follows,
    ]) {
      expect(await db.select().from(table)).toHaveLength(0);
    }
    expect(await validateSession(token)).toBeNull();
  });

  it("rejects malformed and unknown session tokens", async () => {
    expect(await validateSession("not-a-token")).toBeNull();
    expect(await validateSession("A".repeat(43))).toBeNull();
  });
});

describe("Google sign-in callback (research.md R-23, contracts/http-api.md)", () => {
  async function loadFlow() {
    vi.resetModules();
    vi.doMock("@/config/env", async (importOriginal) => {
      const actual = await importOriginal<typeof import("@/config/env")>();
      return {
        ...actual,
        env: { ...actual.env, GOOGLE_CLIENT_ID: "client-1", GOOGLE_CLIENT_SECRET: "secret-1" },
      };
    });
    return import("@/server/services/auth/oauth-flow");
  }

  const jwt = (claims: Record<string, unknown>) =>
    ["e30", Buffer.from(JSON.stringify(claims)).toString("base64url"), "sig"].join(".");

  async function start(flow: Awaited<ReturnType<typeof loadFlow>>) {
    const request = new NextRequest("http://localhost:3000/auth/google", {
      method: "POST",
      headers: {
        origin: "http://localhost:3000",
        "content-type": "application/x-www-form-urlencoded",
      },
      body: "next=%2Ftopic%2Fx",
    });
    const response = await flow.startOAuth(request, "google");
    expect(response.status).toBe(303);
    const location = new URL(response.headers.get("location")!);
    const cookie = response.cookies.get("tc_oauth_google")!;
    return {
      state: location.searchParams.get("state")!,
      nonce: location.searchParams.get("nonce")!,
      cookie: cookie.value,
    };
  }

  function callback(state: string, cookie: string) {
    return new NextRequest(`http://localhost:3000/auth/google/callback?code=c-1&state=${state}`, {
      headers: { cookie: `tc_oauth_google=${cookie}` },
    });
  }

  it("rejects a start POST from another origin", async () => {
    const flow = await loadFlow();
    const request = new NextRequest("http://localhost:3000/auth/google", {
      method: "POST",
      headers: { origin: "https://evil.example" },
    });
    expect((await flow.startOAuth(request, "google")).status).toBe(403);
  });

  it("signs in with a verified email and creates a session", async () => {
    const flow = await loadFlow();
    const s = await start(flow);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          access_token: "at",
          token_type: "Bearer",
          expires_in: 3600,
          id_token: jwt({
            iss: "https://accounts.google.com",
            aud: "client-1",
            exp: Math.floor(Date.now() / 1000) + 600,
            nonce: s.nonce,
            sub: "google-sub-1",
            email: "Ada@Example.org",
            email_verified: true,
            name: "Ada Lovelace",
          }),
        }),
      ),
    );
    const response = await flow.finishOAuth(callback(s.state, s.cookie), "google", {
      code: "c-1",
      state: s.state,
      error: null,
      user: null,
    });
    expect(response.headers.get("location")).toBe("http://localhost:3000/topic/x");
    expect(response.cookies.get("tc_session")?.value).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const [account] = await db
      .select()
      .from(readerAccounts)
      .where(eq(readerAccounts.email, "ada@example.org"));
    expect(account?.displayName).toBe("Ada Lovelace");
  });

  it.each([
    ["state mismatch", { state: "wrong" }, {}],
    ["nonce mismatch", {}, { nonce: "other" }],
    ["unverified email", {}, { email_verified: false }],
    ["wrong audience", {}, { aud: "someone-else" }],
  ])("redirects to /sign-in?error=provider on %s", async (_name, paramOverride, claimOverride) => {
    const flow = await loadFlow();
    const s = await start(flow);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          access_token: "at",
          token_type: "Bearer",
          expires_in: 3600,
          id_token: jwt({
            iss: "https://accounts.google.com",
            aud: "client-1",
            exp: Math.floor(Date.now() / 1000) + 600,
            nonce: s.nonce,
            sub: "google-sub-2",
            email: "eve@example.org",
            email_verified: true,
            ...claimOverride,
          }),
        }),
      ),
    );
    const state = (paramOverride as { state?: string }).state ?? s.state;
    const response = await flow.finishOAuth(callback(state, s.cookie), "google", {
      code: "c-1",
      state,
      error: null,
      user: null,
    });
    expect(response.headers.get("location")).toBe("http://localhost:3000/sign-in?error=provider");
    expect(response.cookies.get("tc_session")).toBeUndefined();
    expect(await db.select().from(readerAccounts)).toHaveLength(0);
  });
});
