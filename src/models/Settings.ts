import mongoose, { Schema, Document, Model } from 'mongoose';

export type PricingAccessMode = 'free' | 'paid' | 'disabled';
export type BillingCycle = 'one_time' | 'monthly' | 'yearly';

export interface IPricingRule {
  key: string;
  label: string;
  description?: string;
  accessMode: PricingAccessMode;
  priceInr: number;
  billingCycle: BillingCycle;
  validityDays: number | null;
  allowSelfSignup: boolean;
  maxProfiles: number;
}

export const DEFAULT_PRICING_RULES: IPricingRule[] = [
  {
    key: 'doctor',
    label: 'Doctor Profile',
    description: 'Complimentary digital profile for verified doctors added by F2 Fintech.',
    accessMode: 'free',
    priceInr: 0,
    billingCycle: 'one_time',
    validityDays: null,
    allowSelfSignup: false,
    maxProfiles: 3,
  },
  {
    key: 'f2_customer',
    label: 'F2 Fintech Customer',
    description: 'Free profile access for F2 Fintech clients managed via Admin Panel.',
    accessMode: 'free',
    priceInr: 0,
    billingCycle: 'one_time',
    validityDays: null,
    allowSelfSignup: false,
    maxProfiles: 3,
  },
  {
    key: 'external',
    label: 'External User',
    description: 'Self-service High Profile Card for external professionals and businesses.',
    accessMode: 'paid',
    priceInr: 499,
    billingCycle: 'yearly',
    validityDays: 365,
    allowSelfSignup: true,
    maxProfiles: 1,
  },
];

export interface ISettings extends Document {
  defaultQrLogoPath?: string;
  siteName: string;
  pricingRules: IPricingRule[];
  updatedAt: Date;
}

const PricingRuleSchema = new Schema<IPricingRule>(
  {
    key: { type: String, required: true, lowercase: true, trim: true },
    label: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    accessMode: {
      type: String,
      enum: ['free', 'paid', 'disabled'],
      default: 'paid',
    },
    priceInr: { type: Number, default: 0, min: 0 },
    billingCycle: {
      type: String,
      enum: ['one_time', 'monthly', 'yearly'],
      default: 'yearly',
    },
    validityDays: { type: Number, default: null },
    allowSelfSignup: { type: Boolean, default: false },
    maxProfiles: { type: Number, default: 1, min: 1 },
  },
  { _id: false }
);

const SettingsSchema = new Schema<ISettings>(
  {
    defaultQrLogoPath: {
      type: String,
      default: '',
    },
    siteName: {
      type: String,
      default: 'High Profile Cards',
    },
    pricingRules: {
      type: [PricingRuleSchema],
      default: () => DEFAULT_PRICING_RULES,
    },
  },
  {
    timestamps: true,
  }
);

if (process.env.NODE_ENV !== 'production' && mongoose.models.Settings) {
  delete (mongoose.models as Record<string, unknown>).Settings;
}

export const Settings: Model<ISettings> =
  mongoose.models.Settings || mongoose.model<ISettings>('Settings', SettingsSchema);

export default Settings;
