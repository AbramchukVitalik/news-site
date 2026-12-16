import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  // Retains the original indexed field name; new values are stable account hashes.
  visitorHash: {
    type: String,
    required: true
  },
  dateKey: {
    type: String,
    required: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  pageViews: {
    type: Number,
    default: 0
  },
  lastPath: {
    type: String,
    default: '/'
  },
  lastVisitedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

schema.index({ visitorHash: 1, dateKey: 1 }, { unique: true });
schema.index({ dateKey: 1, lastVisitedAt: -1 });
schema.index({ createdAt: 1 }, { expireAfterSeconds: 180 * 24 * 60 * 60 });

export default mongoose.model('DailyVisit', schema);
