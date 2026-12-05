import { NextResponse } from 'next/server';
import { deleteVehicleInStore, updateVehicleInStore } from '../../../../lib/fleetStore';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const { vehicle, source } = await updateVehicleInStore(params.id, body);

    if (!vehicle) {
      return NextResponse.json({ error: 'Vehicle not found' }, { status: 404 });
    }

    return NextResponse.json(vehicle, {
      status: 200,
      headers: { 'X-Storage-Mode': source },
    });
  } catch (error) {
    console.error('Error updating vehicle:', error);
    return NextResponse.json({ error: 'Failed to update vehicle' }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const { deleted, source } = await deleteVehicleInStore(params.id);
    return NextResponse.json(
      { deleted, id: params.id },
      { status: 200, headers: { 'X-Storage-Mode': source } }
    );
  } catch (error) {
    console.error('Error deleting vehicle:', error);
    return NextResponse.json({ error: 'Failed to delete vehicle' }, { status: 500 });
  }
}
