// Firebase Cleanup Script - Delete all citizens and workers
// Run this once to clear the database

const { initializeApp } = require('firebase/app');
const { getFirestore, collection, getDocs, deleteDoc, doc, query, where } = require('firebase/firestore');

// Firebase config (from your project)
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

async function cleanupDatabase() {
    console.log('🧹 Starting database cleanup...\n');

    // 1. Delete all citizens
    console.log('📋 Deleting citizens...');
    const citizensQuery = query(collection(db, 'users'), where('role', '==', 'citizen'));
    const citizensDocs = await getDocs(citizensQuery);
    let citizenCount = 0;
    for (const docSnap of citizensDocs.docs) {
        await deleteDoc(doc(db, 'users', docSnap.id));
        citizenCount++;
    }
    console.log(`   ✅ Deleted ${citizenCount} citizens`);

    // 2. Delete all workers
    console.log('👷 Deleting workers...');
    const workersQuery = query(collection(db, 'users'), where('role', '==', 'worker'));
    const workersDocs = await getDocs(workersQuery);
    let workerCount = 0;
    for (const docSnap of workersDocs.docs) {
        await deleteDoc(doc(db, 'users', docSnap.id));
        workerCount++;
    }
    console.log(`   ✅ Deleted ${workerCount} workers`);

    // 3. Delete all reports
    console.log('📝 Deleting all reports...');
    const reportsDocs = await getDocs(collection(db, 'reports'));
    let reportCount = 0;
    for (const docSnap of reportsDocs.docs) {
        await deleteDoc(doc(db, 'reports', docSnap.id));
        reportCount++;
    }
    console.log(`   ✅ Deleted ${reportCount} reports`);

    // 4. Delete all transactions
    console.log('💰 Deleting all transactions...');
    const transactionsDocs = await getDocs(collection(db, 'transactions'));
    let transactionCount = 0;
    for (const docSnap of transactionsDocs.docs) {
        await deleteDoc(doc(db, 'transactions', docSnap.id));
        transactionCount++;
    }
    console.log(`   ✅ Deleted ${transactionCount} transactions`);

    console.log('\n✅ Database cleanup complete!');
    console.log('   - Admin credentials remain intact (stored in code)');
    console.log('   - You can now create fresh citizens and workers');

    process.exit(0);
}

cleanupDatabase().catch(err => {
    console.error('❌ Error during cleanup:', err);
    process.exit(1);
});
