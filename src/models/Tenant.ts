import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ILink {
  _id?: string;
  label: string;
  url: string;
  icon: string;
  enabled: boolean;
  order: number;
  clicks: number;
}

export interface ITheme {
  bgType: 'solid' | 'gradient' | 'image';
  bgColor: string;
  bgColor2: string;
  textColor: string;
  buttonColor: string;
  buttonTextColor: string;
  buttonStyle: 'filled' | 'outline' | 'soft';
  radius: 'sm' | 'md' | 'full';
  bgDesktopImage?: string;
  bgMobileImage?: string;
}

export interface IQr {
  logoPath?: string;
  color: string;
  imagePath: string;
  updatedAt: Date;
}

export interface IPaymentInfo {
  gpay?: string;
  paytm?: string;
  phonepe?: string;
  upiId?: string;
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
}

export interface IGalleryItem {
  _id?: string;
  url: string;
  caption?: string;
}

export interface ILead {
  _id?: string;
  name: string;
  phone: string;
  email?: string;
  note?: string;
  createdAt: Date;
}

export type BillingStatus = 'free' | 'paid' | 'pending_payment';

export interface ITenant extends Document {
  ownerId?: mongoose.Types.ObjectId | null;
  billingStatus?: BillingStatus;
  paidAmount?: number;
  planKey?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  paidAt?: Date | null;
  name: string;
  displayName?: string;
  contactPhone?: string;
  contactEmail?: string;
  contactWebsite?: string;
  designation?: string;
  companyName?: string;
  companyAddress?: string;
  companyBio?: string;
  natureOfBusiness?: string;
  bio?: string;
  avatarPath?: string;
  token: string;
  links: ILink[];
  theme: ITheme;
  qr: IQr;
  paymentInfo?: IPaymentInfo;
  gallery?: IGalleryItem[];
  leads?: ILead[];
  isActive: boolean;
  expiresAt: Date | null;
  views: number;
  createdAt: Date;
  updatedAt: Date;
}

const LinkSchema = new Schema<ILink>(
  {
    label: { type: String, default: '', trim: true },
    url: { type: String, default: '', trim: true },
    icon: { type: String, default: 'link' },
    enabled: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
    clicks: { type: Number, default: 0 },
  },
  { _id: true }
);

const ThemeSchema = new Schema<ITheme>(
  {
    bgType: { type: String, enum: ['solid', 'gradient', 'image'], default: 'solid' },
    bgColor: { type: String, default: '#0f172a' },
    bgColor2: { type: String, default: '#1e293b' },
    textColor: { type: String, default: '#ffffff' },
    buttonColor: { type: String, default: '#ffffff' },
    buttonTextColor: { type: String, default: '#0f172a' },
    buttonStyle: { type: String, enum: ['filled', 'outline', 'soft'], default: 'filled' },
    radius: { type: String, enum: ['sm', 'md', 'full'], default: 'full' },
    bgDesktopImage: { type: String, default: '' },
    bgMobileImage: { type: String, default: '' },
  },
  { _id: false }
);

const QrSchema = new Schema<IQr>(
  {
    logoPath: { type: String, default: '' },
    color: { type: String, default: '#000000' },
    imagePath: { type: String, default: '' },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const PaymentInfoSchema = new Schema<IPaymentInfo>(
  {
    gpay: { type: String, default: '', trim: true },
    paytm: { type: String, default: '', trim: true },
    phonepe: { type: String, default: '', trim: true },
    upiId: { type: String, default: '', trim: true },
    bankName: { type: String, default: '', trim: true },
    accountNumber: { type: String, default: '', trim: true },
    ifscCode: { type: String, default: '', trim: true },
  },
  { _id: false }
);

const GalleryItemSchema = new Schema<IGalleryItem>(
  {
    url: { type: String, required: true, trim: true },
    caption: { type: String, default: '', trim: true },
  },
  { _id: true }
);

const LeadSchema = new Schema<ILead>(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, default: '', trim: true },
    note: { type: String, default: '', trim: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const TenantSchema = new Schema<ITenant>(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    billingStatus: {
      type: String,
      enum: ['free', 'paid', 'pending_payment'],
      default: 'free',
    },
    paidAmount: {
      type: Number,
      default: 0,
    },
    planKey: {
      type: String,
      default: '',
      trim: true,
    },
    razorpayOrderId: {
      type: String,
      default: '',
    },
    razorpayPaymentId: {
      type: String,
      default: '',
    },
    paidAt: {
      type: Date,
      default: null,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    displayName: {
      type: String,
      default: '',
      trim: true,
    },
    contactPhone: {
      type: String,
      default: '',
      trim: true,
    },
    contactEmail: {
      type: String,
      default: '',
      trim: true,
    },
    contactWebsite: {
      type: String,
      default: '',
      trim: true,
    },
    designation: {
      type: String,
      default: '',
      trim: true,
    },
    companyName: {
      type: String,
      default: '',
      trim: true,
    },
    companyAddress: {
      type: String,
      default: '',
      trim: true,
    },
    companyBio: {
      type: String,
      default: '',
      trim: true,
    },
    natureOfBusiness: {
      type: String,
      default: '',
      trim: true,
    },
    bio: {
      type: String,
      maxlength: 500,
      default: '',
      trim: true,
    },
    avatarPath: {
      type: String,
      default: '',
    },
    paymentInfo: {
      type: PaymentInfoSchema,
      default: () => ({}),
    },
    gallery: {
      type: [GalleryItemSchema],
      default: [],
    },
    leads: {
      type: [LeadSchema],
      default: [],
    },
    token: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    links: {
      type: [LinkSchema],
      default: [],
    },
    theme: {
      type: ThemeSchema,
      default: () => ({}),
    },
    qr: {
      type: QrSchema,
      default: () => ({}),
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    views: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    strict: false,
  }
);

if (process.env.NODE_ENV !== 'production' && mongoose.models.Tenant) {
  delete (mongoose.models as any).Tenant;
}

export const Tenant: Model<ITenant> =
  mongoose.models.Tenant || mongoose.model<ITenant>('Tenant', TenantSchema);

export default Tenant;
