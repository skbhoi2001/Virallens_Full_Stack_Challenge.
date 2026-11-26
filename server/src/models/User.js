const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
  },
  { timestamps: true }
);

userSchema.methods.toPublic = function () {
  return { id: this._id, email: this.email, createdAt: this.createdAt };
};

module.exports = mongoose.model('User', userSchema);
