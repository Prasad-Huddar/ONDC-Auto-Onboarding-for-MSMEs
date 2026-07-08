/**
 * Clear old business documents data from database
 * Run with: node clear-database.js
 */

async function clearOldData() {
    console.log('🗑️  Clearing old business documents data...\n');

    try {
        // Dynamic import for ESM
        const { getPool } = await import('./server/db.js');
        const pool = getPool();

        if (!pool) {
            console.error('❌ Database connection not available');
            process.exit(1);
        }

        // Delete old documents
        console.log('Deleting old documents...');
        const docsResult = await pool.query(
            "DELETE FROM documents WHERE user_id = 'anonymous' RETURNING id"
        );
        console.log(`✅ Deleted ${docsResult.rowCount} documents\n`);

        // Delete old business profiles
        console.log('Deleting old business profiles...');
        const profilesResult = await pool.query(
            "DELETE FROM business_profiles WHERE user_id = 'anonymous' RETURNING id"
        );
        console.log(`✅ Deleted ${profilesResult.rowCount} business profiles\n`);

        // Verify deletion
        const verifyDocs = await pool.query(
            "SELECT COUNT(*) as count FROM documents WHERE user_id = 'anonymous'"
        );
        const verifyProfiles = await pool.query(
            "SELECT COUNT(*) as count FROM business_profiles WHERE user_id = 'anonymous'"
        );

        console.log('📊 Verification:');
        console.log(`   Documents remaining: ${verifyDocs.rows[0].count}`);
        console.log(`   Profiles remaining: ${verifyProfiles.rows[0].count}\n`);

        if (verifyDocs.rows[0].count === '0' && verifyProfiles.rows[0].count === '0') {
            console.log('✅ SUCCESS! All old data cleared.');
            console.log('\n🎯 Next steps:');
            console.log('   1. Clear browser cache (Ctrl + Shift + R)');
            console.log('   2. Go to Business Documents page');
            console.log('   3. Upload your Udyam certificate again');
            console.log('   4. Check extracted fields - should now be correct!\n');
        } else {
            console.log('⚠️  Some data may still remain. Check manually.');
        }

        process.exit(0);
    } catch (error) {
        console.error('❌ Error clearing data:', error);
        process.exit(1);
    }
}

// Run the function
clearOldData();
