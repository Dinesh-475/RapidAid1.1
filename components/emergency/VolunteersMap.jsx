'use client'

import { LiveIncidentMap } from './live-incident-map'

export function VolunteersMap({ patient, volunteer, volunteerKey, hospitals }) {
  return <LiveIncidentMap patient={patient} volunteer={volunteer} volunteerKey={volunteerKey} hospitals={hospitals} />
}

