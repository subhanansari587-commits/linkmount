import Settings, {
  DEFAULT_PRICING_RULES,
  IPricingRule,
  ISettings,
} from '@/models/Settings';
import type { AccessOverride } from '@/models/User';

export interface ResolvedUserAccess {
  rule: IPricingRule;
  effectiveMode: 'free' | 'paid' | 'disabled';
  effectivePriceInr: number;
  validityDays: number | null;
  maxProfiles: number;
}

/**
 * Fetches global Settings document, backfilling default pricing rules when absent.
 */
export async function getOrCreateSettings(): Promise<ISettings> {
  let settings = await Settings.findOne();
  if (!settings) {
    settings = await Settings.create({
      siteName: 'High Profile Cards',
      defaultQrLogoPath: '',
      pricingRules: DEFAULT_PRICING_RULES,
    });
  } else if (!settings.pricingRules || settings.pricingRules.length === 0) {
    settings.pricingRules = DEFAULT_PRICING_RULES;
    await settings.save();
  }
  return settings;
}

/**
 * Resolves effective pricing and profile access rules for a given user type & override.
 */
export function resolveUserAccess(
  rules: IPricingRule[],
  userType: string,
  accessOverride: AccessOverride = 'default'
): ResolvedUserAccess {
  const normalizedType = (userType || 'external').toLowerCase().trim();
  const matched =
    rules.find((r) => r.key.toLowerCase() === normalizedType) ||
    rules.find((r) => r.key.toLowerCase() === 'external') ||
    DEFAULT_PRICING_RULES[2];

  if (matched.accessMode === 'disabled') {
    return {
      rule: matched,
      effectiveMode: 'disabled',
      effectivePriceInr: 0,
      validityDays: matched.validityDays ?? null,
      maxProfiles: matched.maxProfiles || 1,
    };
  }

  if (accessOverride === 'free') {
    return {
      rule: matched,
      effectiveMode: 'free',
      effectivePriceInr: 0,
      validityDays: matched.validityDays ?? null,
      maxProfiles: Math.max(matched.maxProfiles || 1, 1),
    };
  }

  if (accessOverride === 'paid') {
    const paidFallback =
      matched.priceInr > 0
        ? matched.priceInr
        : rules.find((r) => r.accessMode === 'paid' && r.priceInr > 0)?.priceInr ?? 499;
    return {
      rule: matched,
      effectiveMode: 'paid',
      effectivePriceInr: paidFallback,
      validityDays: matched.validityDays ?? 365,
      maxProfiles: matched.maxProfiles || 1,
    };
  }

  if (matched.accessMode === 'free' || matched.priceInr <= 0) {
    return {
      rule: matched,
      effectiveMode: 'free',
      effectivePriceInr: 0,
      validityDays: matched.validityDays ?? null,
      maxProfiles: matched.maxProfiles || 1,
    };
  }

  return {
    rule: matched,
    effectiveMode: 'paid',
    effectivePriceInr: matched.priceInr,
    validityDays: matched.validityDays ?? null,
    maxProfiles: matched.maxProfiles || 1,
  };
}
