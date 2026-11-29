import mongoose from 'mongoose';

const memberSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    role: {
      type: String,
      enum: ['owner', 'editor'],
      default: 'editor',
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
    lastAccessedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const roomSchema = new mongoose.Schema(
  {
    roomCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Room title is required'],
      trim: true,
      minlength: [2, 'Room title must be at least 2 characters'],
      maxlength: [80, 'Room title cannot exceed 80 characters'],
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    members: {
      type: [memberSchema],
      default: [],
    },
    language: {
      type: String,
      enum: ['javascript', 'typescript', 'python', 'cpp', 'c', 'java'],
      default: 'javascript',
    },
    visibility: {
      type: String,
      enum: ['public', 'private'],
      default: 'private',
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

roomSchema.index({ 'members.user': 1, updatedAt: -1 });
roomSchema.index({ visibility: 1, updatedAt: -1 });

export const Room = mongoose.model('Room', roomSchema);

