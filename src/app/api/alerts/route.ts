import { NextResponse } from 'next/server';
import { listAlerts, markAlertsSeen, takeUnnotifiedAlerts, unseenAlertCount } from '@/lib/alerts';

// GET  /api/alerts                 -> { alerts, unseen }
// GET  /api/alerts?notify=1        -> alerts not yet shown as desktop notifications (desktop app)
// POST /api/alerts { ids | all }   -> mark as seen
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  if (searchParams.get('notify') === '1') {
    return NextResponse.json({ alerts: takeUnnotifiedAlerts() });
  }
  return NextResponse.json({
    alerts: listAlerts({ unseenOnly: searchParams.get('unseen') === '1', limit: Number(searchParams.get('limit')) || 200 }),
    unseen: unseenAlertCount(),
  });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  if (body.all === true) markAlertsSeen('all');
  else if (Array.isArray(body.ids)) markAlertsSeen(body.ids.map(Number).filter(Number.isFinite));
  return NextResponse.json({ unseen: unseenAlertCount() });
}
