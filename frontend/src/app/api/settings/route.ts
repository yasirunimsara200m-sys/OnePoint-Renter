import { NextResponse } from 'next/server';
import {
  getWhatsAppNumberFromStore,
  saveWhatsAppNumberToStore,
} from '../../../lib/settingsStore';

export const dynamic = 'force-dynamic';

export async function GET() {
  const result = await getWhatsAppNumberFromStore();
  return NextResponse.json(result, {
    status: 200,
    headers: {
      'Cache-Control': 'no-store',
      'X-Storage-Mode': result.source,
    },
  });
}

async function handleSave(request: Request) {
  try {
    const body = await request.json();
    const rawNumber = body?.whatsappNumber;

    if (!rawNumber || typeof rawNumber !== 'string') {
      return NextResponse.json(
        { error: 'Valid WhatsApp number is required.' },
        { status: 400 }
      );
    }

    const result = await saveWhatsAppNumberToStore(rawNumber);
    return NextResponse.json(result, {
      status: 200,
      headers: { 'X-Storage-Mode': result.source },
    });
  } catch (err) {
    console.error('Error saving settings:', err);
    return NextResponse.json({ error: 'Failed to save settings' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  return handleSave(request);
}

export async function PATCH(request: Request) {
  return handleSave(request);
}
