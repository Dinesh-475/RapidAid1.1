import { NextResponse } from 'next/server'

export async function POST() {
  // Stateless JWT logout placeholder.
  // Client should clear access/refresh tokens from storage.
  return NextResponse.json({ success: true }, { status: 200 })
}

