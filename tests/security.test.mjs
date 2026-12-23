import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:3000";

function extractCookie(res) {
  const raw = res.headers.getSetCookie?.() ?? [];
  const header = raw.find((c) => c.startsWith("mam_session="));
  assert.ok(header, "Expected mam_session cookie in Set-Cookie header");
  return header.split(";")[0];
}

async function registerUser(prefix) {
  const suffix = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const username = `${prefix}_${suffix}`.slice(0, 30);
  const res = await fetch(`${BASE_URL}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username,
      email: `${username}@example.test`,
      displayName: `Test ${prefix}`,
      password: "Password123!",
    }),
  });
  assert.equal(res.status, 201, `Register ${prefix} failed: ${res.status}`);
  return { cookie: extractCookie(res), user: (await res.json()).user };
}

function cleanupLocalTestUsers(userIds) {
  const dbPath = path.join(process.cwd(), ".data", "mam-db.json");
  if (!fs.existsSync(dbPath)) return;
  try {
    const db = JSON.parse(fs.readFileSync(dbPath, "utf8"));
    const idSet = new Set(userIds);
    db.users = (db.users || []).filter((u) => !idSet.has(u.id));
    db.records = (db.records || []).filter((r) => !idSet.has(r.userId));
    db.wishlist = (db.wishlist || []).filter((w) => !idSet.has(w.userId));
    db.activityLogs = (db.activityLogs || []).filter((l) => !idSet.has(l.actorId));
    fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), "utf8");
  } catch {
    // ignore cleanup error if using remote Supabase
  }
}

test("unauthenticated GET endpoints return 401", async () => {
  for (const endpoint of [
    "/api/journals",
    "/api/wishlist",
    "/api/activity-logs",
    "/api/map/clusters",
  ]) {
    const res = await fetch(`${BASE_URL}${endpoint}`);
    assert.equal(res.status, 401, `Expected 401 on ${endpoint}, got ${res.status}`);
  }
});

test("security headers are present on responses", async () => {
  const res = await fetch(`${BASE_URL}/login`);
  assert.equal(res.headers.get("x-frame-options"), "DENY");
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  assert.equal(res.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
  const csp = res.headers.get("content-security-policy");
  assert.ok(csp && csp.includes("default-src 'self'"), "Expected CSP header");
});

test("cross-user IDOR is blocked and SVG data URL is rejected", async () => {
  const userA = await registerUser("seca");
  const userB = await registerUser("secb");

  let journalId;
  let wishlistId;

  try {
    // SVG data URL must be rejected
    const badSvgRes = await fetch(`${BASE_URL}/api/journals`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: userA.cookie,
      },
      body: JSON.stringify({
        title: "Test SVG Block",
        category: "Bakso & Mie",
        rating: 4,
        latitude: -6.25,
        longitude: 106.8,
        note: "Test catatan keamanan",
        photos: [
          {
            id: "svg1",
            url: "data:image/svg+xml;base64,PHN2Zy8+",
          },
        ],
      }),
    });
    assert.equal(badSvgRes.status, 400, "Expected SVG data URL to be rejected with 400");

    // User A creates a valid journal
    const createJournalRes = await fetch(`${BASE_URL}/api/journals`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: userA.cookie,
      },
      body: JSON.stringify({
        title: "Warung Test Security",
        category: "Bakso & Mie",
        rating: 5,
        latitude: -6.25,
        longitude: 106.8,
        note: "Catatan uji kepemilikan",
      }),
    });
    assert.equal(createJournalRes.status, 201);
    journalId = (await createJournalRes.json()).journal.id;

    // User B cannot GET, PATCH, or DELETE User A's journal
    const bGet = await fetch(`${BASE_URL}/api/journals/${journalId}`, {
      headers: { Cookie: userB.cookie },
    });
    assert.equal(bGet.status, 403, "Expected 403 for cross-user journal GET");

    const bPatch = await fetch(`${BASE_URL}/api/journals/${journalId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: userB.cookie,
      },
      body: JSON.stringify({ title: "Unauthorized Edit" }),
    });
    assert.equal(bPatch.status, 403, "Expected 403 for cross-user journal PATCH");

    const bDelete = await fetch(`${BASE_URL}/api/journals/${journalId}`, {
      method: "DELETE",
      headers: { Cookie: userB.cookie },
    });
    assert.equal(bDelete.status, 403, "Expected 403 for cross-user journal DELETE");

    // User A creates a wishlist item
    const createWishRes = await fetch(`${BASE_URL}/api/wishlist`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: userA.cookie,
      },
      body: JSON.stringify({
        title: "Wishlist Test Security",
        category: "Kopi",
        area: "Kemang",
        note: "Uji akses wishlist",
        latitude: -6.26,
        longitude: 106.81,
        radiusMeters: 500,
      }),
    });
    assert.equal(createWishRes.status, 201);
    wishlistId = (await createWishRes.json()).item.id;

    // User B cannot PATCH or DELETE User A's wishlist item
    const bWishPatch = await fetch(`${BASE_URL}/api/wishlist/${wishlistId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: userB.cookie,
      },
      body: JSON.stringify({ visited: true }),
    });
    assert.equal(bWishPatch.status, 403, "Expected 403 for cross-user wishlist PATCH");

    const bWishDelete = await fetch(`${BASE_URL}/api/wishlist/${wishlistId}`, {
      method: "DELETE",
      headers: { Cookie: userB.cookie },
    });
    assert.equal(bWishDelete.status, 403, "Expected 403 for cross-user wishlist DELETE");

    // User A can delete their own records
    const aDelJournal = await fetch(`${BASE_URL}/api/journals/${journalId}`, {
      method: "DELETE",
      headers: { Cookie: userA.cookie },
    });
    assert.equal(aDelJournal.status, 200, "Owner should be able to delete own journal");

    const aDelWish = await fetch(`${BASE_URL}/api/wishlist/${wishlistId}`, {
      method: "DELETE",
      headers: { Cookie: userA.cookie },
    });
    assert.equal(aDelWish.status, 200, "Owner should be able to delete own wishlist item");
  } finally {
    cleanupLocalTestUsers([userA.user.id, userB.user.id]);
  }
});
