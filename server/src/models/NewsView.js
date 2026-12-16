import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  newsId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'News',
    required: true
  },
  viewerHash: {
    type: String,
    required: true
  },
  dateKey: {
    type: String,
    required: true
  },
  viewedAt: {
    type: Date,
    default: Date.now
  }
}, {
  versionKey: false
});

// One counted view per article and viewer per UTC calendar day.
schema.index({ newsId: 1, viewerHash: 1, dateKey: 1 }, { unique: true });

// Old deduplication records are no longer needed after the daily window.
schema.index({ viewedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 2 });

export default mongoose.model('NewsView', schema);
