import { NextResponse } from 'next/server';
import { DEFAULT_FLEET } from '../../../lib/defaultFleet';
import { createVehicleInStore, listVehiclesFromStore } from '../../../lib/fleetStore';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category');
    const transmission = searchParams.get('transmission');
    const location = searchParams.get('location');
    const maxDailyRate = searchParams.get('maxDailyRate');

    const { vehicles: allVehicles, source } = await listVehiclesFromStore();
    let vehicles = [...allVehicles];

    if (category && category !== 'ALL') {
      vehicles = vehicles.filter((b) => b.category === category);
    }

    if (transmission && transmission !== 'ALL') {
      vehicles = vehicles.filter((b) => b.transmission === transmission);
    }

    if (location && location !== 'ALL' && location !== 'All') {
      vehicles = vehicles.filter((b) => b.location.toLowerCase() === location.toLowerCase());
    }

    if (maxDailyRate) {
      const rate = Number(maxDailyRate);
      if (!isNaN(rate)) {
        vehicles = vehicles.filter((b) => b.dailyRateLkr <= rate);
      }
    }

    return NextResponse.json(vehicles, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
        'X-Storage-Mode': source,
      },
    });
  } catch (error) {
    console.error('Error fetching vehicles:', error);
    return NextResponse.json(DEFAULT_FLEET, {
      status: 200,
      headers: { 'X-Storage-Mode': 'memory' },
    });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body?.name || !body?.plateNumber || !body?.imageUrl) {
      return NextResponse.json(
        { error: 'Vehicle name, plate number, and photo link are required.' },
        { status: 400 }
      );
    }

    const { vehicle, source } = await createVehicleInStore(body);
    return NextResponse.json(vehicle, {
      status: 201,
      headers: { 'X-Storage-Mode': source },
    });
  } catch (error) {
    console.error('Error creating vehicle:', error);
    return NextResponse.json({ error: 'Failed to create vehicle' }, { status: 500 });
  }
}
