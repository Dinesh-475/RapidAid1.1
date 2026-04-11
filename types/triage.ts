export type TriageGender = 'male' | 'female' | 'other' | 'prefer_not_to_say' | ''
export type TriageInjuryType =
  | 'drowning'
  | 'road_accident'
  | 'fall'
  | 'burn'
  | 'heart_issue'
  | 'unconscious'
  | 'other'
  | ''
export type TriageBleedingLevel = 'none' | 'minor' | 'heavy' | ''
export type TriageConsciousness = 'conscious' | 'semi_conscious' | 'unconscious' | ''
export type TriageBreathingStatus = 'normal' | 'difficulty' | 'not_breathing' | ''
export type TriageTimeSinceIncident =
  | 'just_now'
  | 'lt_10m'
  | 'between_10_30m'
  | 'gt_30m'
  | 'unknown'
  | ''

export type DerivedSeverity = 'low' | 'medium' | 'high'

export interface TriageFormState {
  helpingSomeoneElse: boolean
  gender: TriageGender
  approximateAge: string
  injuryType: TriageInjuryType
  bleedingLevel: TriageBleedingLevel
  consciousness: TriageConsciousness
  breathingStatus: TriageBreathingStatus
  timeSinceIncident: TriageTimeSinceIncident
  notes: string
}

export interface TriageValidationErrors {
  gender?: string
  approximateAge?: string
  injuryType?: string
  bleedingLevel?: string
  consciousness?: string
  breathingStatus?: string
}

export interface TriageLocationSnapshot {
  lat: number | null
  lng: number | null
  address?: string | null
}

export interface SelectedHospitalSnapshot {
  placeId?: string | null
  name?: string | null
  address?: string | null
  phone?: string | null
  lat?: number | null
  lng?: number | null
}

export interface TriagePayload {
  helpingSomeoneElse: boolean
  gender: Exclude<TriageGender, ''>
  approximateAge: number
  injuryType: Exclude<TriageInjuryType, ''>
  bleedingLevel: Exclude<TriageBleedingLevel, ''>
  consciousness: Exclude<TriageConsciousness, ''>
  breathingStatus: Exclude<TriageBreathingStatus, ''>
  timeSinceIncident: Exclude<TriageTimeSinceIncident, ''> | null
  notes: string | null
  location: TriageLocationSnapshot
  selectedHospital: SelectedHospitalSnapshot | null
  timestamp: string
  derivedSeverity: DerivedSeverity
}
