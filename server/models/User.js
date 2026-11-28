const mongoose = require('mongoose');

// Role: student (default) can join clubs and RSVP; leader can also start clubs;
// admin can do everything plus manage users from the admin page.
const userSchema = new mongoose.Schema({
  FirstName: String,
  LastName: String,
  Login: { type: String, unique: true },
  Password: String,
  Email: String,
  Role: { type: String, enum: ['student', 'leader', 'admin'], default: 'student' },
  Verified: Boolean,
  VerifyToken: String,
  VerifyExpires: Date,
  ResetToken: String,
  ResetExpires: Date,
}, { timestamps: true });

module.exports = mongoose.models.User || mongoose.model('User', userSchema, 'users');
