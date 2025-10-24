
const db = require('../config/db.config');
const logger = require('../config/logger');

const { seedRoles } = require('./roleSeeder');
const { seedUsers } = require('./userSeeder');



/**
 * Main database seeding function
 * Runs all available seeders in the correct order
 */
const seedDatabase = async () => {
  try {
    console.warn('🌱 Starting database seeding process...\n');
    
    // Ensure database connection
    await db.sequelize.authenticate();
    logger.info('Database connection established for seeding');
    console.warn('✅ Database connection established');

    // Sync database models (create tables if they don't exist)
    await db.sequelize.sync({ alter: true });
    console.warn('✅ Database models synchronized');
    
    // Run seeders in order
    console.warn('\n📦 Running seeders...\n');
    
    //Seed roles and permissions (must be first)
    console.warn('1️⃣ Seeding roles and permissions...');
    await seedRoles();
    
    // Seed users
    console.warn('2️⃣ Seeding users...');
    await seedUsers();
  


    
    console.warn('\n🎉 Database seeding completed successfully!');
    console.warn('📊 All seeders have been executed');
    
  } catch (error) {
    logger.error('Database seeding failed:', error);
    console.error('❌ Database seeding failed:', error.message);
    console.error('\n🔍 Error details:', error);
    throw error;
  }
};

/**
 * Reset database function
 * WARNING: This will drop all tables and recreate them
 */
const resetDatabase = async () => {
  try {
    console.warn('⚠️  WARNING: This will reset the entire database!');
    console.warn('🗑️  Dropping all tables...');
    
    await db.sequelize.drop();
    console.warn('✅ All tables dropped');
    
    await db.sequelize.sync({ force: true });
    console.warn('✅ Database schema recreated');
    
    console.warn('\n🌱 Running seeders after reset...');
    await seedDatabase();
    
  } catch (error) {
    logger.error('Database reset failed:', error);
    console.error('❌ Database reset failed:', error.message);
    throw error;
  }
};

/**
 * Check database status
 */
const checkDatabase = async () => {
  try {
    await db.sequelize.authenticate();
    console.warn('✅ Database connection: OK');
    
    // Check if tables exist
    const tables = await db.sequelize.getQueryInterface().showAllTables();
    console.warn(`📊 Found ${tables.length} tables:`, tables.join(', '));
    
    // Check roles
    const { Role, RolePermission, User } = db.models;
    const roleCount = await Role.count();
    const permissionCount = await RolePermission.count();
    const userCount = await User.count();
    
    console.warn(`👥 Roles: ${roleCount}`);
    console.warn(`🔐 Permissions: ${permissionCount}`);
    console.warn(`👤 Users: ${userCount}`);
    
  } catch (error) {
    console.error('❌ Database check failed:', error.message);
    throw error;
  }
};

// CLI interface
const main = async () => {
  const command = process.argv[2];
  
  try {
    switch (command) {
      case 'seed':
        await seedDatabase();
        break;
      case 'reset':
        await resetDatabase();
        break;
      case 'check':
        await checkDatabase();
        break;
      case 'roles':
        console.warn('🔐 Seeding roles only...');
        await db.sequelize.authenticate();
        await db.sequelize.sync({ alter: true });
        await seedRoles();
        break;
      case 'users':
        console.warn('👤 Seeding users only...');
        await db.sequelize.authenticate();
        await db.sequelize.sync({ alter: true });
        await seedUsers();
        break;
      default:
        console.warn('📖 Usage:');
        console.warn('  node seeders/seed.js seed    - Run all seeders');
        // console.warn('  node seeders/seed.js reset   - Reset database and run seeders');
        console.warn('  node seeders/seed.js check   - Check database status');
        console.warn('  node seeders/seed.js roles   - Seed roles only');
        console.warn('  node seeders/seed.js users   - Seed users only');
        console.warn('');
        console.warn('💡 You can also run: npm run seed');
        process.exit(0);
    }
    
    console.warn('\n✨ Operation completed successfully!');
    process.exit(0);
    
  } catch (error) {
    console.error('\n💥 Operation failed:', error.message);
    process.exit(1);
  } finally {
    // Close database connection
    if (db.sequelize) {
      await db.sequelize.close();
    }
  }
};

// Export functions for use in other files
module.exports = {
  seedDatabase,
  resetDatabase,
  checkDatabase
};

// Run CLI if this file is executed directly
if (require.main === module) {
  main();
}
