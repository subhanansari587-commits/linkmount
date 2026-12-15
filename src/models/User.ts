import mongoose, { Schema, Document, Model } from 'mongoose';

export type AccessOverride = 'default' | 'free' | 'paid';

export interface IUser extends Document {
  name: string;
  email: string;
  phone?: string;
  passwordHash?: string;
  emailVerified?: boolean;
  emailVerifiedAt?: Date | null;
  userType: string;
  accessOverride: AccessOverride;
  createdBy: 'self' | 'admin';
  isActive: boolean;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    phone: {
      type: String,
      default: '',
      trim: true,
    },
    passwordHash: {
      type: String,
      default: '',
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    emailVerifiedAt: {
      type: Date,
      default: null,
    },
    userType: {
      type: String,
      default: 'external',
      lowercase: true,
      trim: true,
      index: true,
    },
    accessOverride: {
      type: String,
      enum: ['default', 'free', 'paid'],
      default: 'default',
    },
    createdBy: {
      type: String,
      enum: ['self', 'admin'],
      default: 'self',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

if (process.env.NODE_ENV !== 'production' && mongoose.models.User) {
  delete (mongoose.models as Record<string, unknown>).User;
}

export const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>('User', UserSchema);

export default User;
