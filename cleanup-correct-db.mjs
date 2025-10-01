// Complete Firebase Cleanup - Using CORRECT database ID 'default12'
import { initializeApp } from 'firebase/app';
import { initializeFirestore, collection, getDocs, deleteDoc, doc } from 'firebase/firestore';

const firebaseConfig = {
    apiKey: "AIzaSyBFt7PEMy0mPwOBNI8IGkwHm3XtBCfjdLw",
    authDomain: "srms-smartroadmaintaincesystem.firebaseapp.com",
    projectId: "srms-smartroadmaintaincesystem",
    storageBucket: "srms-smartroadmaintaincesystem.firebasestorage.app",
    messagingSenderId: "768806953497",
    appId: "1:768806953497:web:bb33c7bdf6f429131f9b9f"
};

const app = initializeApp(firebaseConfig);

// IMPORTANT: Use the custom database ID 'default12' that the app uses!
const db = initializeFirestore(app, {}, 'default12');

async function cleanupCorrectDatabase() {
    console.log('🔍 Cleaning CORRECT database (default12)...\n');

    // Check and delete users
    console.log('👥 Checking users...');
    const usersSnapshot = await getDocs(collection(db, 'users'));
    console.log(`Found ${usersSnapshot.size} users`);

    let deletedCount = 0;
    for (const docSnap of usersSnapshot.docs) {
        const data = docSnap.data();
        console.log(`  Found: ${data.name} (${data.role}) - ${data.email || data.phone}`);

        // Delete only citizens and workers, keep admin
        if (data.role === 'citizen' || data.role === 'worker') {
            await deleteDoc(doc(db, 'users', docSnap.id));
            console.log(`    ❌ DELETED: ${data.name}`);
            deletedCount++;
        } else {
            console.log(`    ✅ KEPT (admin): ${data.name}`);
        }
    }
    console.log(`\n✅ Deleted ${deletedCount} citizen/worker users`);

    // Delete all reports
    console.log('\n📝 Deleting reports...');
    const reportsSnapshot = await getDocs(collection(db, 'reports'));
    for (const docSnap of reportsSnapshot.docs) {
        await deleteDoc(doc(db, 'reports', docSnap.id));
    }
    console.log(`✅ Deleted ${reportsSnapshot.size} reports`);

    // Delete all transactions
    console.log('\n💰 Deleting transactions...');
    const transactionsSnapshot = await getDocs(collection(db, 'transactions'));
    for (const docSnap of transactionsSnapshot.docs) {
        await deleteDoc(doc(db, 'transactions', docSnap.id));
    }
    console.log(`✅ Deleted ${transactionsSnapshot.size} transactions`);

    // Delete all notifications
    console.log('\n🔔 Deleting notifications...');
    const notificationsSnapshot = await getDocs(collection(db, 'notifications'));
    for (const docSnap of notificationsSnapshot.docs) {
        await deleteDoc(doc(db, 'notifications', docSnap.id));
    }
    console.log(`✅ Deleted ${notificationsSnapshot.size} notifications`);

    console.log('\n🎉 Database cleanup complete from default12!');
    console.log('   Now refresh the website and old users should be gone.');

    process.exit(0);
}

cleanupCorrectDatabase().catch(err => {
    console.error('❌ Error:', err);
    process.exit(1);
});
