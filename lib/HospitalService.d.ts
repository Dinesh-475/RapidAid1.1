export type Hospital = {
  placeId: string
  name: string
  lat: number
  lng: number
  vicinity?: string
}

export function getNearbyHospitals(params: {
  lat: number
  lng: number
  radius?: number
  limit?: number
  signal?: AbortSignal
}): Promise<Hospital[]>

