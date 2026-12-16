import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  newsId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'News',
    required: true
  },
  viewedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

schema.index({
  userId: 1,
  newsId: 1
}, {
  unique: true
});

schema.index({
  userId: 1,
  viewedAt: -1
});

export default mongoose.model('ReadingHistory', schema);
