import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 180
  },
  slug: {
    type: String,
    required: true,
    unique: true
  },
  content: {
    type: String,
    required: true
  },
  preview: {
    type: String,
    default: ''
  },
  image: {
    type: String,
    default: ''
  },
  authorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  categoryId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    required: true
  },
  tags: {
    type: [String],
    default: []
  },
  views: {
    type: Number,
    default: 0
  },
  likesCount: {
    type: Number,
    default: 0
  },
  dislikesCount: {
    type: Number,
    default: 0
  },
  commentsCount: {
    type: Number,
    default: 0
  },
  status: {
    type: String,
    enum: ['draft', 'published'],
    default: 'draft'
  },
  publishedAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

schema.index({
  slug: 1
}, {
  unique: true
});

schema.index({
  status: 1,
  createdAt: -1
});

schema.index({
  categoryId: 1,
  status: 1,
  createdAt: -1
});

schema.index({
  status: 1,
  publishedAt: -1
});

schema.index({
  categoryId: 1,
  status: 1,
  publishedAt: -1
});

schema.index({
  views: -1,
  status: 1
});

schema.index({
  title: 'text',
  content: 'text',
  tags: 'text'
});

export default mongoose.model('News', schema);
