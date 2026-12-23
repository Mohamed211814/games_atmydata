import { NextResponse } from 'next/server';
import { getSettings, saveSettings } from '@/lib/settings';
import { logActivity } from '@/lib/activity';
import { AppSettings } from '@/types';

export async function GET() {
  return NextResponse.json(getSettings());
}

const num = (v: unknown, min: number, max: number, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as Partial<AppSettings>;
    const current = getSettings();
    const fees: Record<string, number> = {};
    for (const [name, value] of Object.entries(body.platformFees ?? current.platformFees)) {
      if (name.trim()) fees[name.trim()] = num(value, 0, 90, 0);
    }
    const next: AppSettings = {
      platformFees: fees,
      feesConfigured: body.platformFees ? true : current.feesConfigured,
      pricing: {
        mode: body.pricing?.mode === 'margin' ? 'margin' : body.pricing?.mode === 'multiplier' ? 'multiplier' : current.pricing.mode,
        multiplier: num(body.pricing?.multiplier ?? current.pricing.multiplier, 1, 20, 3),
        marginPercent: num(body.pricing?.marginPercent ?? current.pricing.marginPercent, 0, 1000, 50),
        rounding: (['none', '99', 'whole'] as const).includes(body.pricing?.rounding as 'none') ? body.pricing!.rounding! : current.pricing.rounding,
      },
      jobs: {
        stockSyncMinutes: num(body.jobs?.stockSyncMinutes ?? current.jobs.stockSyncMinutes, 0, 1440, 10),
        buyLinkCheckMinutes: num(body.jobs?.buyLinkCheckMinutes ?? current.jobs.buyLinkCheckMinutes, 0, 1440, 5),
        savedSearchMinutes: num(body.jobs?.savedSearchMinutes ?? current.jobs.savedSearchMinutes, 0, 1440, 15),
      },
      autoPauseOnSupplierLoss: typeof body.autoPauseOnSupplierLoss === 'boolean' ? body.autoPauseOnSupplierLoss : current.autoPauseOnSupplierLoss,
      staleDays: num(body.staleDays ?? current.staleDays, 1, 365, 30),
    };
    saveSettings(next);
    logActivity('settings', 'Settings updated');
    return NextResponse.json(next);
  } catch (error) {
    console.error('PUT settings error:', error);
    return NextResponse.json({ error: 'Invalid settings' }, { status: 400 });
  }
}
