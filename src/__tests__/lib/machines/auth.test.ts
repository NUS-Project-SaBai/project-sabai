import type { Session } from "@supabase/supabase-js";
import { runMachine } from "@/lib/machines/machine";
import {
  authEventFromSupabase,
  authMachine,
  currentSession,
  endsSession,
  type AuthEvent,
  type AuthState,
} from "@/lib/machines/auth";
import { loginPath, safeRedirectPath } from "@/lib/machines/authRedirect";

const session = { access_token: "a", user: { id: "u1" } } as Session;
const refreshed = { access_token: "b", user: { id: "u1" } } as Session;

const unknown: AuthState = { kind: "unknown" };
const signedIn: AuthState = { kind: "signedIn", session };
const signingOut: AuthState = { kind: "signingOut", session };
const signedOutNone: AuthState = { kind: "signedOut", reason: "none" };
const signedOutUser: AuthState = { kind: "signedOut", reason: "user" };
const expired: AuthState = { kind: "expired" };

describe("authMachine", () => {
  it.each<[string, AuthState, AuthEvent, AuthState]>([
    [
      "unknown + stored session",
      unknown,
      { type: "sessionLoaded", session },
      signedIn,
    ],
    [
      "unknown + no session",
      unknown,
      { type: "sessionLoaded", session: null },
      signedOutNone,
    ],
    [
      "unknown + SIGNED_IN",
      unknown,
      { type: "sessionChanged", session },
      signedIn,
    ],
    [
      "unknown + SIGNED_OUT",
      unknown,
      { type: "signedOut" },
      { kind: "signedOut", reason: "remote" },
    ],
    [
      "unknown + sign out",
      unknown,
      { type: "signOutRequested" },
      { kind: "signingOut", session: null },
    ],
    ["unknown + UNAUTHORIZED", unknown, { type: "unauthorized" }, expired],
    [
      "signedIn + token refresh",
      signedIn,
      { type: "sessionChanged", session: refreshed },
      { kind: "signedIn", session: refreshed },
    ],
    [
      "signedIn + SIGNED_OUT elsewhere",
      signedIn,
      { type: "signedOut" },
      { kind: "signedOut", reason: "remote" },
    ],
    ["signedIn + sign out", signedIn, { type: "signOutRequested" }, signingOut],
    ["signedIn + UNAUTHORIZED", signedIn, { type: "unauthorized" }, expired],
    ["signingOut + done", signingOut, { type: "signedOut" }, signedOutUser],
    ["signingOut + failed", signingOut, { type: "signOutFailed" }, signedIn],
    [
      "signingOut (from unknown) + failed",
      { kind: "signingOut", session: null },
      { type: "signOutFailed" },
      unknown,
    ],
    [
      "signedOut (never had one) + SIGNED_OUT",
      signedOutNone,
      { type: "signedOut" },
      { kind: "signedOut", reason: "remote" },
    ],
    [
      "signedOut + signed in again",
      signedOutUser,
      { type: "sessionChanged", session },
      signedIn,
    ],
    [
      "expired + signed in again",
      expired,
      { type: "sessionChanged", session },
      signedIn,
    ],
  ])("%s", (_name, from, event, to) => {
    expect(authMachine.transition(from, event)).toEqual(to);
  });

  it.each<[string, AuthState, AuthEvent]>([
    // The race: a late getSession() must not undo what events said.
    [
      "signedIn + late getSession",
      signedIn,
      { type: "sessionLoaded", session: null },
    ],
    ["signedIn + same session", signedIn, { type: "sessionChanged", session }],
    ["signedIn + stray failure", signedIn, { type: "signOutFailed" }],
    // A double click signs out once.
    ["signingOut + sign out again", signingOut, { type: "signOutRequested" }],
    [
      "signingOut + token refresh",
      signingOut,
      { type: "sessionChanged", session: refreshed },
    ],
    ["signingOut + UNAUTHORIZED", signingOut, { type: "unauthorized" }],
    [
      "signedOut + late getSession",
      signedOutUser,
      { type: "sessionLoaded", session },
    ],
    ["signedOut + SIGNED_OUT again", signedOutUser, { type: "signedOut" }],
    ["signedOut + UNAUTHORIZED", signedOutUser, { type: "unauthorized" }],
    ["signedOut + sign out", signedOutUser, { type: "signOutRequested" }],
    ["expired + our own local sign-out", expired, { type: "signedOut" }],
    ["expired + UNAUTHORIZED again", expired, { type: "unauthorized" }],
    ["expired + late getSession", expired, { type: "sessionLoaded", session }],
  ])("ignores %s", (_name, from, event) => {
    expect(authMachine.transition(from, event)).toBe(from);
  });

  it("walks a whole session", () => {
    expect(
      runMachine(authMachine, [
        { type: "sessionLoaded", session: null },
        { type: "sessionChanged", session },
        { type: "signOutRequested" },
        { type: "signOutRequested" },
        { type: "signedOut" },
        { type: "signedOut" },
      ]),
    ).toEqual(signedOutUser);
  });

  it("says when a state ends the session (clear data, go to login)", () => {
    expect(
      [
        unknown,
        signedIn,
        signingOut,
        signedOutNone,
        signedOutUser,
        expired,
      ].map(endsSession),
    ).toEqual([false, false, false, false, true, true]);
    expect(endsSession({ kind: "signedOut", reason: "remote" })).toBe(true);
  });

  it("exposes the session only while signed in", () => {
    expect(currentSession(signedIn)).toBe(session);
    expect(currentSession(signingOut)).toBeNull();
    expect(currentSession(expired)).toBeNull();
  });

  it("maps Supabase auth events", () => {
    expect(authEventFromSupabase("INITIAL_SESSION", null)).toEqual({
      type: "sessionLoaded",
      session: null,
    });
    expect(authEventFromSupabase("SIGNED_OUT", null)).toEqual({
      type: "signedOut",
    });
    expect(authEventFromSupabase("TOKEN_REFRESHED", session)).toEqual({
      type: "sessionChanged",
      session,
    });
    expect(authEventFromSupabase("TOKEN_REFRESHED", null)).toBeNull();
  });
});

describe("safeRedirectPath", () => {
  it.each([
    ["/vitals/3", "/vitals/3"],
    ["/patient/12?tab=visits#top", "/patient/12?tab=visits#top"],
    ["/patient/../orders", "/orders"],
  ])("keeps the same-site path %s", (value, expected) => {
    expect(safeRedirectPath(value)).toBe(expected);
  });

  it.each([
    undefined,
    ["/a", "/b"],
    "",
    "patient",
    "//evil.example",
    "/\\evil.example",
    "https://evil.example/patient",
    "javascript:alert(1)",
    "/login",
    "/login?redirectTo=/patient",
    "/\tevil",
  ])("falls back home for %j", (value) => {
    expect(safeRedirectPath(value)).toBe("/patient");
  });

  it("builds the login path with a safe return", () => {
    expect(loginPath()).toBe("/login");
    expect(loginPath("/patient/12?tab=a")).toBe(
      "/login?redirectTo=%2Fpatient%2F12%3Ftab%3Da",
    );
    expect(loginPath("//evil.example")).toBe("/login");
  });
});
