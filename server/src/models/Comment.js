import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  newsId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'News',
    required: true,
    index: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  text: {
    type: String,
    required: true,
    trim: true,
    maxlength: 2000
  },
  status: {
    type: String,
    enum: ['visible', 'hidden'],
    default: 'visible'
  }
}, {
  timestamps: true
});

schema.index({
  newsId: 1,
  status: 1,
  createdAt: -1
});

export default mongoose.model('Comment', schema);
