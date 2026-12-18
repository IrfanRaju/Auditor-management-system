const User = require('./models/User');

// Creates the default admin only if there is no admin at all.
// If the admin later renames/changes the password, this will NOT overwrite it.
async function ensureDefaultAdmin() {
  const count = await User.countDocuments({ role: 'admin' });
  if (count > 0) return;
  const username = (process.env.ADMIN_USERNAME || 'admin').toLowerCase().trim();
  const password = process.env.ADMIN_PASSWORD || 'admin@123';
  const admin = new User({
    name: process.env.ADMIN_NAME || 'Administrator',
    username,
    role: 'admin',
    phone: process.env.WHATSAPP_RECIPIENT || '',
  });
  await admin.setPassword(password);
  await admin.save();
  console.log(`Default admin created (username: ${username}). Change the password after first login.`);
}

module.exports = { ensureDefaultAdmin };
