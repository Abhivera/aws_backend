const bcrypt = require('bcrypt');

const { sequelize, User, Role } = require('../config/db.config');
const logger = require('../config/logger');
const CognitoAuthService = require('../services/cognito.service');

const ensureRole = async (type, name, description) => {
  const [role] = await Role.findOrCreate({
    where: { type },
    defaults: { name, type, description }
  });
  return role;
};

const seedUsers = async () => {
  try {
    await sequelize.authenticate();
    logger.info('Database connection established for user seeding');

    // Ensure required roles exist
    const superAdminRole = await ensureRole('super_admin', 'Super Admin', 'Full system access');
    const userRole = await ensureRole('user', 'Regular User', 'Standard user permissions');

    const defaultPassword = process.env.SEED_USER_PASSWORD || 'Admin@12345';
    const hashedPassword = await bcrypt.hash(defaultPassword, 12);

    const usersToSeed = [
      {
        email: 'abhijitakadeveloper@gmail.com',
        fullName: 'Abhijit Super Admin',
        phoneNumber: '+919876543210',
        roleId: superAdminRole.id,
        status: 'active',
        emailVerifiedAt: new Date(),
        password: hashedPassword,
      },
      {
        email: 'moviesabhijit@gmail.com',
        fullName: 'Abhijit User',
        phoneNumber: '+919876543211',
        roleId: userRole.id,
        status: 'active',
        emailVerifiedAt: new Date(),
        password: hashedPassword,
      }
    ];

    let createdCount = 0;
    const cognitoService = new CognitoAuthService();

    for (const userData of usersToSeed) {
      const [user, created] = await User.findOrCreate({
        where: { email: userData.email },
        defaults: {
          email: userData.email,
          fullName: userData.fullName,
          phoneNumber: userData.phoneNumber,
          roleId: userData.roleId,
          status: userData.status,
          emailVerifiedAt: userData.emailVerifiedAt,
          password: userData.password,
        }
      });

      if (!created) {
        // Ensure role is correct if user already exists
        const needsUpdate = user.roleId !== userData.roleId || user.fullName !== userData.fullName || user.phoneNumber !== userData.phoneNumber || user.status !== 'active' || !user.emailVerifiedAt || !user.password;
        if (needsUpdate) {
          user.roleId = userData.roleId;
          user.fullName = userData.fullName;
          user.phoneNumber = userData.phoneNumber;
          user.status = 'active';
          if (!user.emailVerifiedAt) user.emailVerifiedAt = new Date();
          if (!user.password) user.password = hashedPassword;
          await user.save();
          console.warn(`🔁 Updated existing user: ${user.email}`);
        } else {
          console.warn(`ℹ️  User already exists: ${user.email}`);
        }
      } else {
        createdCount++;
        console.warn(`✅ Created user: ${user.email}`);
      }

      // Ensure Cognito account exists and is linked
      try {
        if (cognitoService && cognitoService.isConfigured) {
          if (!user.cognitoSub) {
            const result = await cognitoService.createCognitoUser(
              user.email,
              user.fullName,
              user.phoneNumber || null
            );
            await user.update({
              cognitoSub: result.cognitoSub,
              cognitoUsername: result.cognitoUsername || user.email,
            });
            // Ensure permanent password is set to service password used by backend flows
            await cognitoService.ensurePermanentPasswordSet(user.email);
            console.warn(`🔐 Cognito user provisioned and linked: ${user.email}`);
          } else {
            // Ensure permanent password exists even if already linked
            await cognitoService.ensurePermanentPasswordSet(user.email);
            console.warn(`ℹ️  Cognito already linked for: ${user.email}`);
          }
        } else {
          console.warn('⚠️  Cognito not configured. Skipping Cognito provisioning for', user.email);
        }
      } catch (cognitoError) {
        console.warn(`⚠️  Failed to provision/link Cognito for ${user.email}:`, cognitoError?.message || cognitoError);
      }
    }

    console.warn(`\n📊 Users seeding complete. ${createdCount} new user(s) created.`);
  } catch (error) {
    logger.error('Error seeding users:', error);
    console.error('❌ Error seeding users:', error.message);
    throw error;
  }
};

const runSeeder = async () => {
  try {
    console.warn('👤 Starting user seeding process...');
    await seedUsers();
    process.exit(0);
  } catch (error) {
    console.error('❌ User seeding failed:', error.message);
    process.exit(1);
  }
};

if (require.main === module) {
  runSeeder();
}

module.exports = { seedUsers };


