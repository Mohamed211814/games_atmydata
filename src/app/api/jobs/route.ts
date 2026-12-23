import { NextResponse } from 'next/server';
import { isJobName, jobStatus, runJob } from '@/lib/jobs';

export async function GET() {
  return NextResponse.json(jobStatus());
}

/** Body: { name } — runs that job now and waits for it. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  if (!isJobName(body?.name)) return NextResponse.json({ error: 'Unknown job' }, { status: 400 });
  const result = await runJob(body.name);
  return NextResponse.json(result, { status: result.ok ? 200 : 500 });
}
