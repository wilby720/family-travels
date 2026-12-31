import { afterAll, beforeAll, beforeEach, describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";

const PROJECT_ID = "family-travels-rules-test";
const RULES = readFileSync(resolve(import.meta.dir, "../firestore.rules"), "utf8");

let testEnv: RulesTestEnvironment;

function authedDb(uid: string, email: string, emailVerified = true) {
  return testEnv
    .authenticatedContext(uid, {
      email,
      email_verified: emailVerified,
    })
    .firestore();
}

beforeAll(async () => {
  const hostPort = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";
  const [host, portStr] = hostPort.split(":");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      host,
      port: Number(portStr),
      rules: RULES,
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "allowlist", "jwilber@gmail.com"), {
      email: "jwilber@gmail.com",
      isAdmin: true,
      invitedBy: "bootstrap",
    });
    await setDoc(doc(db, "allowlist", "shana@gmail.com"), {
      email: "shana@gmail.com",
      isAdmin: false,
      invitedBy: "jwilber@gmail.com",
    });
    await setDoc(doc(db, "allowlist", "kid1@gmail.com"), {
      email: "kid1@gmail.com",
      isAdmin: false,
      invitedBy: "jwilber@gmail.com",
    });
  });
});

afterAll(async () => {
  await testEnv?.cleanup();
});

describe("Firestore Security Rules — Allowlist, Member Invites & Group Isolation", () => {
  it("blocks unauthenticated users from reading or writing anything", async () => {
    const db = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, "allowlist", "jwilber@gmail.com")));
    await assertFails(getDocs(collection(db, "groups")));
    await assertFails(
      setDoc(doc(db, "groups", "g1"), {
        name: "Anon",
        ownerEmails: ["anon@gmail.com"],
        memberEmails: ["anon@gmail.com"],
        createdByEmail: "anon@gmail.com",
      }),
    );
  });

  it("blocks authenticated users who are NOT on the allowlist", async () => {
    const strangerDb = authedDb("stranger-1", "stranger@gmail.com");

    // Can check own allowlist doc (returns missing), cannot read someone else's or list all
    const own = await assertSucceeds(getDoc(doc(strangerDb, "allowlist", "stranger@gmail.com")));
    expect(own.exists()).toBe(false);
    await assertFails(getDoc(doc(strangerDb, "allowlist", "jwilber@gmail.com")));
    await assertFails(getDocs(collection(strangerDb, "allowlist")));

    // Cannot self-allowlist
    await assertFails(
      setDoc(doc(strangerDb, "allowlist", "stranger@gmail.com"), {
        email: "stranger@gmail.com",
        isAdmin: false,
        invitedBy: "stranger@gmail.com",
      }),
    );

    // Cannot create a group
    await assertFails(
      setDoc(doc(strangerDb, "groups", "g-stranger"), {
        name: "Sneaky",
        ownerEmails: ["stranger@gmail.com"],
        memberEmails: ["stranger@gmail.com"],
        createdByEmail: "stranger@gmail.com",
      }),
    );
  });

  it("allows any approved member to invite a new Google account as non-admin, but prevents privilege escalation", async () => {
    const kidDb = authedDb("kid-1", "kid1@gmail.com");

    // Kid 1 can invite partner@gmail.com to the allowlist as non-admin
    await assertSucceeds(
      setDoc(doc(kidDb, "allowlist", "partner@gmail.com"), {
        email: "partner@gmail.com",
        isAdmin: false,
        invitedBy: "kid1@gmail.com",
      }),
    );

    // Kid 1 CANNOT create an admin entry
    await assertFails(
      setDoc(doc(kidDb, "allowlist", "hacker@gmail.com"), {
        email: "hacker@gmail.com",
        isAdmin: true,
        invitedBy: "kid1@gmail.com",
      }),
    );

    // Kid 1 CANNOT spoof invitedBy
    await assertFails(
      setDoc(doc(kidDb, "allowlist", "spoof@gmail.com"), {
        email: "spoof@gmail.com",
        isAdmin: false,
        invitedBy: "jwilber@gmail.com",
      }),
    );

    // Kid 1 CANNOT modify or delete an existing allowlist entry
    await assertFails(
      updateDoc(doc(kidDb, "allowlist", "kid1@gmail.com"), { isAdmin: true }),
    );
    await assertFails(deleteDoc(doc(kidDb, "allowlist", "jwilber@gmail.com")));
  });

  it("enforces strict isolation between family group and kid's private group (even against Site Admin)", async () => {
    const jeffDb = authedDb("jeff", "jwilber@gmail.com");
    const kidDb = authedDb("kid-1", "kid1@gmail.com");

    // Jeff creates Wilber Family group with Shana & Kid 1
    await assertSucceeds(
      setDoc(doc(jeffDb, "groups", "family"), {
        name: "Wilber Family",
        ownerEmails: ["jwilber@gmail.com", "shana@gmail.com"],
        memberEmails: ["jwilber@gmail.com", "shana@gmail.com", "kid1@gmail.com"],
        createdByEmail: "jwilber@gmail.com",
      }),
    );
    await assertSucceeds(
      setDoc(doc(jeffDb, "groups", "family", "trips", "t1"), {
        title: "Yellowstone 2024",
        startDate: "2024-07-10",
        endDate: "2024-07-18",
        locationName: "Yellowstone, WY",
        tags: ["road-trip"],
        activities: [],
        source: "manual",
        createdByEmail: "jwilber@gmail.com",
      }),
    );

    // Kid 1 invites partner@gmail.com and creates a private group
    await assertSucceeds(
      setDoc(doc(kidDb, "allowlist", "partner@gmail.com"), {
        email: "partner@gmail.com",
        isAdmin: false,
        invitedBy: "kid1@gmail.com",
      }),
    );
    await assertSucceeds(
      setDoc(doc(kidDb, "groups", "kid-private"), {
        name: "Kid 1 & Partner",
        ownerEmails: ["kid1@gmail.com"],
        memberEmails: ["kid1@gmail.com", "partner@gmail.com"],
        createdByEmail: "kid1@gmail.com",
      }),
    );
    await assertSucceeds(
      setDoc(doc(kidDb, "groups", "kid-private", "trips", "t-priv"), {
        title: "Weekend in Banff",
        startDate: "2025-09-01",
        endDate: "2025-09-04",
        locationName: "Banff, AB",
        tags: ["mountains"],
        activities: [],
        source: "manual",
        createdByEmail: "kid1@gmail.com",
      }),
    );

    const partnerDb = authedDb("partner", "partner@gmail.com");

    // Partner CAN read and add trips to kid-private
    const privTrip = await assertSucceeds(
      getDoc(doc(partnerDb, "groups", "kid-private", "trips", "t-priv")),
    );
    expect(privTrip.data()?.title).toBe("Weekend in Banff");

    // Partner CANNOT see Wilber Family or its trips
    await assertFails(getDoc(doc(partnerDb, "groups", "family")));
    await assertFails(getDoc(doc(partnerDb, "groups", "family", "trips", "t1")));

    // Jeff (EVEN AS SITE ADMIN!) CANNOT read or write kid-private or its trips
    await assertFails(getDoc(doc(jeffDb, "groups", "kid-private")));
    await assertFails(getDoc(doc(jeffDb, "groups", "kid-private", "trips", "t-priv")));
    await assertFails(
      setDoc(doc(jeffDb, "groups", "kid-private", "trips", "t-snoop"), {
        title: "Snooping",
        startDate: "2025-01-01",
        endDate: "2025-01-02",
        locationName: "Nowhere",
        tags: [],
        activities: [],
        source: "manual",
        createdByEmail: "jwilber@gmail.com",
      }),
    );

    // Scoped group listing queries return ONLY each user's groups
    const jeffGroups = await assertSucceeds(
      getDocs(query(collection(jeffDb, "groups"), where("memberEmails", "array-contains", "jwilber@gmail.com"))),
    );
    expect(jeffGroups.docs.map((d) => d.id)).toEqual(["family"]);

    const kidGroups = await assertSucceeds(
      getDocs(query(collection(kidDb, "groups"), where("memberEmails", "array-contains", "kid1@gmail.com"))),
    );
    expect(kidGroups.docs.map((d) => d.id).sort()).toEqual(["family", "kid-private"]);

    const partnerGroups = await assertSucceeds(
      getDocs(query(collection(partnerDb, "groups"), where("memberEmails", "array-contains", "partner@gmail.com"))),
    );
    expect(partnerGroups.docs.map((d) => d.id)).toEqual(["kid-private"]);
  });

  it("enforces owner vs member permissions including safe self-leave", async () => {
    const jeffDb = authedDb("jeff", "jwilber@gmail.com");
    const kidDb = authedDb("kid-1", "kid1@gmail.com");

    await assertSucceeds(
      setDoc(doc(jeffDb, "groups", "family"), {
        name: "Wilber Family",
        ownerEmails: ["jwilber@gmail.com"],
        memberEmails: ["jwilber@gmail.com", "shana@gmail.com", "kid1@gmail.com"],
        createdByEmail: "jwilber@gmail.com",
      }),
    );

    // Non-owner Kid 1 CANNOT delete group or remove Shana or rename group
    await assertFails(deleteDoc(doc(kidDb, "groups", "family")));
    await assertFails(
      updateDoc(doc(kidDb, "groups", "family"), {
        memberEmails: ["jwilber@gmail.com", "kid1@gmail.com"],
      }),
    );
    await assertFails(
      updateDoc(doc(kidDb, "groups", "family"), {
        name: "Renamed by Kid",
      }),
    );

    // Non-owner Kid 1 CAN remove ONLY themselves to leave
    await assertSucceeds(
      updateDoc(doc(kidDb, "groups", "family"), {
        memberEmails: ["jwilber@gmail.com", "shana@gmail.com"],
        updatedAt: "2026-12-31T00:00:00Z",
      }),
    );
  });
});
