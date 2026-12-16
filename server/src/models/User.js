import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 60
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  passwordHash: {
    type: String,
    required: true,
    select: false
  },
  role: {
    type: String,
    enum: ['user', 'admin', 'editor', 'moderator'],
    default: 'user'
  },
  avatar: {
    type: String,
    default: ''
  },
  status: {
    type: String,
    enum: ['active', 'blocked'],
    default: 'active'
  },
  refreshTokenHash: {
    type: String,
    select: false,
    default: null
  },
  passwordResetTokenHash: {
    type: String,
    select: false,
    default: null
  },
  passwordResetExpiresAt: {
    type: Date,
    select: false,
    default: null
  }
}, {
  timestamps: true
});

schema.index({
  email: 1
}, {
  unique: true
});

export default mongoose.model('User', schema);
