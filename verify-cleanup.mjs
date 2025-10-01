// Complete Firebase Cleanup - Delete ALL users from Firestore AND Firebase Auth
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, deleteDoc, doc, query, where } from 'firebase/firestore';

const firebaseConfig = {
    apiKey: "AIzaSyBFt7PEMy0mPwOBNI8IGkwHm3XtBCfjdLw",
    authDomain: "srms-smartroadmaintaincesystem.firebaseapp.com",
    projectId: "srms-smartroadmaintaincesystem",
    storageBucket: "srms-smartroadmaintaincesystem.firebasestorage.app",
    messagingSenderId: "768806953497",
    appId: "1:768806953497:web:bb33c7bdf6f429131f9b9f"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function verifyAndCleanup() {
    console.log('🔍 Checking current Firestore data...\n');

    // Check what's still in Firestore
    const usersSnapshot = await getDocs(collection(db, 'users'));
    console.log(`Found ${usersSnapshot.size} users in Firestore:`);

    for (const docSnap of usersSnapshot.docs) {
        const data = docSnap.data();
        console.log(`  - ${data.name} (${data.role}) - ${data.email || data.phone}`);
    }

    if (usersSnapshot.size === 0) {
        console.log('  ✅ No users found - Firestore is clean!');
    } else {
        console.log('\n🧹 Deleting remaining users...');
        for (const docSnap of usersSnapshot.docs) {
            const data = docSnap.data();
            if (data.role !== 'admin') {
                await deleteDoc(doc(db, 'users', docSnap.id));
                console.log(`  ❌ Deleted: ${data.name}`);
            } else {
                console.log(`  ⏭️ Skipped admin: ${data.name}`);
            }
        }
    }

    // Check reports
    const reportsSnapshot = await getDocs(collection(db, 'reports'));
    console.log(`\nFound ${reportsSnapshot.size} reports in Firestore`);
    if (reportsSnapshot.size > 0) {
        console.log('🧹 Deleting reports...');
        for (const docSnap of reportsSnapshot.docs) {
            await deleteDoc(doc(db, 'reports', docSnap.id));
        }
        console.log(`  ✅ Deleted ${reportsSnapshot.size} reports`);
    }

    // Check transactions
    const transactionsSnapshot = await getDocs(collection(db, 'transactions'));
    console.log(`Found ${transactionsSnapshot.size} transactions in Firestore`);
    if (transactionsSnapshot.size > 0) {
        console.log('🧹 Deleting transactions...');
        for (const docSnap of transactionsSnapshot.docs) {
            await deleteDoc(doc(db, 'transactions', docSnap.id));
        }
        console.log(`  ✅ Deleted ${transactionsSnapshot.size} transactions`);
    }

    console.log('\n✅ Firestore cleanup complete!');
    console.log('\n⚠️  NOTE: If old credentials still work, you need to:');
    console.log('   1. Go to Firebase Console: https://console.firebase.google.com');
    console.log('   2. Select your project: srms-smartroadmaintaincesystem');
    console.log('   3. Go to "Authentication" > "Users" tab');
    console.log('   4. Delete all users EXCEPT admin');
    console.log('   (Firebase Auth users cannot be deleted via client SDK)');

    process.exit(0);
}

verifyAndCleanup().catch(err => {
    console.error('❌ Error:', err);
    process.exit(1);
});
