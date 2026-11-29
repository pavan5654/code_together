import mongoose from 'mongoose';

const fileSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    language: {
      type: String,
      default: 'javascript',
      trim: true,
    },
    content: {
      type: String,
      default: '',
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const workspaceSchema = new mongoose.Schema(
  {
    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      required: true,
      unique: true,
      index: true,
    },
    files: {
      type: [fileSchema],
      default: [],
    },
    activeFile: {
      type: String,
      default: '',
    },
    snapshot: {
      type: Buffer,
      default: null,
    },
  },
  {
    timestamps: { createdAt: false, updatedAt: true },
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.__v;
        if (ret.snapshot && Buffer.isBuffer(ret.snapshot)) {
          ret.snapshot = ret.snapshot.toString('base64');
        }
        return ret;
      },
    },
  }
);

export const Workspace = mongoose.model('Workspace', workspaceSchema);

