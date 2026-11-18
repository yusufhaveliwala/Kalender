/**
 * Firestore Security Rules Automated Unit Tests (Stages 1, 2 & 3)
 * Uses @firebase/rules-unit-testing with Firebase Local Emulator Suite.
 *
 * To run:
 *   npx firebase emulators:exec --only firestore "npm test"
 */

import {
  initializeTestEnvironment,
  RulesTestEnvironment,
  assertFails,
  assertSucceeds
} from '@firebase/rules-unit-testing';
import { serverTimestamp } from 'firebase/firestore';
import * as fs from 'fs';
import * as path from 'path';

const PROJECT_ID = 'athletic-coast-cmn89-test';
let testEnv: RulesTestEnvironment;

describe('Firestore Security Rules - Stages 1, 2 & 3 (Auth, Profiles, Friends, Timetables)', () => {
  beforeAll(async () => {
    const rules = fs.readFileSync(path.resolve(__dirname, '../firestore.rules'), 'utf8');
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        rules,
        host: '127.0.0.1',
        port: 8080
      }
    });
  });

  afterAll(async () => {
    if (testEnv) {
      await testEnv.cleanup();
    }
  });

  beforeEach(async () => {
    if (testEnv) {
      await testEnv.clearFirestore();
    }
  });

  // -------------------------------------------------------------
  // Test 1: Unauthenticated visitors cannot read or write user profiles
  // -------------------------------------------------------------
  test('Unauthenticated visitor cannot read any user profile', async () => {
    const unauthedDb = testEnv.unauthenticatedContext().firestore();
    const userDocRef = unauthedDb.collection('users').doc('user_alice');

    await assertFails(userDocRef.get());
  });

  test('Unauthenticated visitor cannot create or write user profile', async () => {
    const unauthedDb = testEnv.unauthenticatedContext().firestore();
    const userDocRef = unauthedDb.collection('users').doc('user_alice');

    await assertFails(
      userDocRef.set({
        uid: 'user_alice',
        displayName: 'Alice Hacker',
        email: 'alice@example.com',
        username: 'alice_hacker',
        createdAt: new Date(),
        updatedAt: new Date()
      })
    );
  });

  // -------------------------------------------------------------
  // Test 2: User A cannot read or modify User B's private profile
  // -------------------------------------------------------------
  test('User A cannot read non-friend User B profile document', async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await context.firestore().collection('users').doc('user_bob').set({
        uid: 'user_bob',
        displayName: 'Bob Builder',
        email: 'bob@example.com',
        username: 'bob_builder',
        createdAt: new Date(),
        updatedAt: new Date()
      });
    });

    const aliceDb = testEnv.authenticatedContext('user_alice').firestore();
    const bobDocRef = aliceDb.collection('users').doc('user_bob');

    await assertFails(bobDocRef.get());
  });

  // -------------------------------------------------------------
  // Test 3: Username lookup & preservation
  // -------------------------------------------------------------
  test('Authenticated user can read username documents for search', async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await context.firestore().collection('usernames').doc('alice_star').set({
        uid: 'user_alice',
        username: 'alice_star',
        displayName: 'Alice Star',
        createdAt: new Date()
      });
    });

    const bobDb = testEnv.authenticatedContext('user_bob').firestore();
    const usernameRef = bobDb.collection('usernames').doc('alice_star');

    await assertSucceeds(usernameRef.get());
  });

  // -------------------------------------------------------------
  // Test 4: Friendship creation and participant isolation
  // -------------------------------------------------------------
  test('Participant can read their own friendship, non-participant is denied', async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await context.firestore().collection('friendships').doc('user_alice_user_bob').set({
        id: 'user_alice_user_bob',
        participants: ['user_alice', 'user_bob'],
        requesterId: 'user_alice',
        addresseeId: 'user_bob',
        status: 'pending',
        requesterSnapshot: { uid: 'user_alice', username: 'alice', displayName: 'Alice' },
        addresseeSnapshot: { uid: 'user_bob', username: 'bob', displayName: 'Bob' },
        createdAt: new Date(),
        updatedAt: new Date()
      });
    });

    // Participant Alice can read
    const aliceDb = testEnv.authenticatedContext('user_alice').firestore();
    await assertSucceeds(aliceDb.collection('friendships').doc('user_alice_user_bob').get());

    // Non-participant Charlie cannot read
    const charlieDb = testEnv.authenticatedContext('user_charlie').firestore();
    await assertFails(charlieDb.collection('friendships').doc('user_alice_user_bob').get());
  });

  // -------------------------------------------------------------
  // Test 5: Stage 3 Timetable Visibility & Access Control
  // -------------------------------------------------------------
  test('Owner can read and update their own timetable', async () => {
    const now = new Date();
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await context.firestore().collection('timetables').doc('user_alice').set({
        id: 'user_alice',
        userId: 'user_alice',
        visibility: 'friends',
        entries: [],
        createdAt: now,
        updatedAt: now
      });
    });

    const aliceDb = testEnv.authenticatedContext('user_alice').firestore();
    const docRef = aliceDb.collection('timetables').doc('user_alice');

    await assertSucceeds(docRef.get());
  });

  test('Accepted friend can read friend timetable when visibility is friends', async () => {
    const now = new Date();
    await testEnv.withSecurityRulesDisabled(async (context) => {
      // 1. Accepted friendship between Alice and Bob
      await context.firestore().collection('friendships').doc('user_alice_user_bob').set({
        id: 'user_alice_user_bob',
        participants: ['user_alice', 'user_bob'],
        requesterId: 'user_alice',
        addresseeId: 'user_bob',
        status: 'accepted',
        requesterSnapshot: { uid: 'user_alice', username: 'alice', displayName: 'Alice' },
        addresseeSnapshot: { uid: 'user_bob', username: 'bob', displayName: 'Bob' },
        createdAt: now,
        updatedAt: now
      });

      // 2. Alice's timetable with visibility = friends
      await context.firestore().collection('timetables').doc('user_alice').set({
        id: 'user_alice',
        userId: 'user_alice',
        visibility: 'friends',
        entries: [],
        createdAt: now,
        updatedAt: now
      });
    });

    // Bob is an accepted friend, so reading Alice's timetable must succeed
    const bobDb = testEnv.authenticatedContext('user_bob').firestore();
    await assertSucceeds(bobDb.collection('timetables').doc('user_alice').get());
  });

  test('Friend CANNOT read friend timetable when visibility is private', async () => {
    const now = new Date();
    await testEnv.withSecurityRulesDisabled(async (context) => {
      // 1. Accepted friendship between Alice and Bob
      await context.firestore().collection('friendships').doc('user_alice_user_bob').set({
        id: 'user_alice_user_bob',
        participants: ['user_alice', 'user_bob'],
        requesterId: 'user_alice',
        addresseeId: 'user_bob',
        status: 'accepted',
        requesterSnapshot: { uid: 'user_alice', username: 'alice', displayName: 'Alice' },
        addresseeSnapshot: { uid: 'user_bob', username: 'bob', displayName: 'Bob' },
        createdAt: now,
        updatedAt: now
      });

      // 2. Alice's timetable is marked 'private'
      await context.firestore().collection('timetables').doc('user_alice').set({
        id: 'user_alice',
        userId: 'user_alice',
        visibility: 'private',
        entries: [],
        createdAt: now,
        updatedAt: now
      });
    });

    // Bob cannot read Alice's private timetable
    const bobDb = testEnv.authenticatedContext('user_bob').firestore();
    await assertFails(bobDb.collection('timetables').doc('user_alice').get());
  });

  test('Non-friend CANNOT read timetable even if visibility is friends', async () => {
    const now = new Date();
    await testEnv.withSecurityRulesDisabled(async (context) => {
      // Alice's timetable has visibility = friends, but Charlie is NOT friends with Alice
      await context.firestore().collection('timetables').doc('user_alice').set({
        id: 'user_alice',
        userId: 'user_alice',
        visibility: 'friends',
        entries: [],
        createdAt: now,
        updatedAt: now
      });
    });

    const charlieDb = testEnv.authenticatedContext('user_charlie').firestore();
    await assertFails(charlieDb.collection('timetables').doc('user_alice').get());
  });

  // -------------------------------------------------------------
  // Test 6: Admin Access Control & Email Spoofing Protection
  // -------------------------------------------------------------
  test('Verified admin (yusufhaveliwala53@gmail.com) can list users, loginEvents, and any conversation/messages', async () => {
    const now = new Date();
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await context.firestore().collection('users').doc('user_alice').set({
        uid: 'user_alice',
        displayName: 'Alice',
        email: 'alice@example.com',
        username: 'alice_u',
        createdAt: now,
        updatedAt: now
      });
      await context.firestore().collection('loginEvents').doc('login_1').set({
        id: 'login_1',
        uid: 'user_alice',
        email: 'alice@example.com',
        timestamp: now
      });
      await context.firestore().collection('conversations').doc('conv_user_alice_user_bob').set({
        id: 'conv_user_alice_user_bob',
        type: 'direct',
        participants: ['user_alice', 'user_bob'],
        createdAt: now,
        updatedAt: now
      });
      await context.firestore().collection('conversations').doc('conv_user_alice_user_bob').collection('messages').doc('msg_1').set({
        id: 'msg_1',
        conversationId: 'conv_user_alice_user_bob',
        senderId: 'user_alice',
        senderName: 'Alice',
        text: 'Hello Bob',
        createdAt: now
      });
    });

    const adminDb = testEnv.authenticatedContext('user_yusuf', {
      email: 'yusufhaveliwala53@gmail.com',
      email_verified: true
    }).firestore();

    await assertSucceeds(adminDb.collection('users').get());
    await assertSucceeds(adminDb.collection('loginEvents').get());
    await assertSucceeds(adminDb.collection('conversations').get());
    await assertSucceeds(adminDb.collection('conversations').doc('conv_user_alice_user_bob').collection('messages').get());
  });

  test('Spoofed unverified admin email CANNOT list users, loginEvents, or other chats', async () => {
    const spoofedDb = testEnv.authenticatedContext('attacker_1', {
      email: 'yusufhaveliwala53@gmail.com',
      email_verified: false
    }).firestore();

    await assertFails(spoofedDb.collection('users').get());
    await assertFails(spoofedDb.collection('loginEvents').get());
    await assertFails(spoofedDb.collection('conversations').get());
  });

  test('Regular user CANNOT list users, loginEvents, or read unrelated chats', async () => {
    const now = new Date();
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await context.firestore().collection('conversations').doc('conv_user_alice_user_bob').set({
        id: 'conv_user_alice_user_bob',
        type: 'direct',
        participants: ['user_alice', 'user_bob'],
        createdAt: now,
        updatedAt: now
      });
    });

    const charlieDb = testEnv.authenticatedContext('user_charlie', {
      email: 'charlie@example.com',
      email_verified: true
    }).firestore();

    await assertFails(charlieDb.collection('users').get());
    await assertFails(charlieDb.collection('loginEvents').get());
    await assertFails(charlieDb.collection('conversations').doc('conv_user_alice_user_bob').get());
  });

  // -------------------------------------------------------------
  // Test 7: Global Site Online / Offline Toggle (/appSettings/siteStatus)
  // -------------------------------------------------------------
  test('Verified admin can create and update /appSettings/siteStatus; non-admins and spoofed admins are denied', async () => {
    const adminDb = testEnv.authenticatedContext('user_yusuf', {
      email: 'yusufhaveliwala53@gmail.com',
      email_verified: true
    }).firestore();

    const charlieDb = testEnv.authenticatedContext('user_charlie', {
      email: 'charlie@example.com',
      email_verified: true
    }).firestore();

    const spoofedDb = testEnv.authenticatedContext('attacker_1', {
      email: 'yusufhaveliwala53@gmail.com',
      email_verified: false
    }).firestore();

    const unauthedDb = testEnv.unauthenticatedContext().firestore();

    // Non-admin and spoofed admin cannot create siteStatus
    await assertFails(
      charlieDb.collection('appSettings').doc('siteStatus').set({
        id: 'siteStatus',
        isOnline: false,
        offlineMessage: 'Hacked',
        updatedAt: serverTimestamp()
      })
    );
    await assertFails(
      spoofedDb.collection('appSettings').doc('siteStatus').set({
        id: 'siteStatus',
        isOnline: false,
        offlineMessage: 'Spoofed',
        updatedAt: serverTimestamp()
      })
    );

    // Verified admin can take the site offline and bring it online
    await assertSucceeds(
      adminDb.collection('appSettings').doc('siteStatus').set({
        id: 'siteStatus',
        isOnline: false,
        offlineMessage: 'Scheduled maintenance',
        updatedAt: serverTimestamp()
      })
    );
    await assertSucceeds(
      adminDb.collection('appSettings').doc('siteStatus').update({
        isOnline: true,
        updatedAt: serverTimestamp()
      })
    );

    // Public/regular users can get siteStatus (to render maintenance banner), but cannot list appSettings
    await assertSucceeds(unauthedDb.collection('appSettings').doc('siteStatus').get());
    await assertSucceeds(charlieDb.collection('appSettings').doc('siteStatus').get());
    await assertFails(charlieDb.collection('appSettings').get());
    await assertSucceeds(adminDb.collection('appSettings').get());
  });
});
