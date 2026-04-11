import type {
  DerivedSeverity,
  SelectedHospitalSnapshot,
  TriageFormState,
  TriageLocationSnapshot,
  TriagePayload,
  TriageValidationErrors,
} from '@/types/triage'

export const TRIAGE_GENDER_OPTIONS = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'other', label: 'Other' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
] as const

export const TRIAGE_INJURY_OPTIONS = [
  { value: 'drowning', label: 'Drowning' },
  { value: 'road_accident', label: 'Road accident' },
  { value: 'fall', label: 'Fall' },
  { value: 'burn', label: 'Burn' },
  { value: 'heart_issue', label: 'Heart issue / chest pain' },
  { value: 'unconscious', label: 'Unconscious' },
  { value: 'other', label: 'Other' },
] as const

export const TRIAGE_BLEEDING_OPTIONS = [
  { value: 'none', label: 'No visible bleeding' },
  { value: 'minor', label: 'Minor bleeding' },
  { value: 'heavy', label: 'Heavy / uncontrolled bleeding' },
] as const

export const TRIAGE_CONSCIOUSNESS_OPTIONS = [
  { value: 'conscious', label: 'Conscious' },
  { value: 'semi_conscious', label: 'Semi-conscious' },
  { value: 'unconscious', label: 'Unconscious' },
] as const

export const TRIAGE_BREATHING_OPTIONS = [
  { value: 'normal', label: 'Normal' },
  { value: 'difficulty', label: 'Difficulty breathing' },
  { value: 'not_breathing', label: 'Not breathing / gasping' },
] as const

export const TRIAGE_TIME_OPTIONS = [
  { value: 'just_now', label: 'Just now' },
  { value: 'lt_10m', label: '< 10 minutes' },
  { value: 'between_10_30m', label: '10–30 minutes' },
  { value: 'gt_30m', label: '> 30 minutes' },
  { value: 'unknown', label: 'Unknown' },
] as const

const FIELD_LABELS = {
  gender: 'Gender',
  injuryType: 'Injury type',
  bleedingLevel: 'Bleeding',
  consciousness: 'Consciousness level',
  breathingStatus: 'Breathing',
} as const

function getOptionLabel<T extends readonly { value: string; label: string }[]>(
  options: T,
  value: string,
) {
  return options.find((option) => option.value === value)?.label || ''
}

export function createInitialTriageFormState(): TriageFormState {
  return {
    helpingSomeoneElse: false,
    gender: '',
    approximateAge: '',
    injuryType: '',
    bleedingLevel: '',
    consciousness: '',
    breathingStatus: '',
    timeSinceIncident: '',
    notes: '',
  }
}

export function validateTriageForm(value: TriageFormState): TriageValidationErrors {
  const errors: TriageValidationErrors = {}

  if (!value.gender) {
    errors.gender = `${FIELD_LABELS.gender} is required.`
  }

  if (value.approximateAge.trim() === '') {
    errors.approximateAge = 'Approximate age is required.'
  } else {
    const age = Number(value.approximateAge)
    if (!Number.isInteger(age) || age < 0 || age > 120) {
      errors.approximateAge = 'Enter an age between 0 and 120.'
    }
  }

  if (!value.injuryType) {
    errors.injuryType = `${FIELD_LABELS.injuryType} is required.`
  }

  if (!value.bleedingLevel) {
    errors.bleedingLevel = `${FIELD_LABELS.bleedingLevel} is required.`
  }

  if (!value.consciousness) {
    errors.consciousness = `${FIELD_LABELS.consciousness} is required.`
  }

  if (!value.breathingStatus) {
    errors.breathingStatus = `${FIELD_LABELS.breathingStatus} is required.`
  }

  return errors
}

export function isTriageFormValid(value: TriageFormState) {
  return Object.keys(validateTriageForm(value)).length === 0
}

export function buildTriageSummary(value: TriageFormState) {
  const parts: string[] = []

  if (value.helpingSomeoneElse) {
    parts.push('Helping someone else')
  }

  const genderLabel = getOptionLabel(TRIAGE_GENDER_OPTIONS, value.gender)
  if (genderLabel) parts.push(genderLabel)

  if (value.approximateAge.trim()) parts.push(`~${value.approximateAge} years`)

  const injuryLabel = getOptionLabel(TRIAGE_INJURY_OPTIONS, value.injuryType)
  if (injuryLabel) parts.push(injuryLabel)

  const bleedingLabel = getOptionLabel(TRIAGE_BLEEDING_OPTIONS, value.bleedingLevel)
  if (bleedingLabel) parts.push(bleedingLabel)

  const consciousnessLabel = getOptionLabel(TRIAGE_CONSCIOUSNESS_OPTIONS, value.consciousness)
  if (consciousnessLabel) parts.push(consciousnessLabel)

  return parts.length > 0 ? parts.join(', ') : 'Add patient details before calling 112.'
}

export function deriveSeverityFromTriage(value: TriageFormState): DerivedSeverity {
  // Simple fallback mapping for systems that still expect a severity band.
  // Heavy bleeding, absent breathing, or unconscious state immediately escalate to "high".
  if (
    value.bleedingLevel === 'heavy' ||
    value.breathingStatus === 'not_breathing' ||
    value.consciousness === 'unconscious'
  ) {
    return 'high'
  }

  if (
    value.breathingStatus === 'difficulty' ||
    value.consciousness === 'semi_conscious' ||
    value.injuryType === 'heart_issue' ||
    value.injuryType === 'drowning'
  ) {
    return 'medium'
  }

  return 'low'
}

export function buildTriagePayload({
  value,
  location,
  selectedHospital,
}: {
  value: TriageFormState
  location: TriageLocationSnapshot | null
  selectedHospital: SelectedHospitalSnapshot | null
}): TriagePayload {
  return {
    helpingSomeoneElse: value.helpingSomeoneElse === true,
    gender: value.gender || 'prefer_not_to_say',
    approximateAge: Number(value.approximateAge),
    injuryType: value.injuryType || 'other',
    bleedingLevel: value.bleedingLevel || 'none',
    consciousness: value.consciousness || 'conscious',
    breathingStatus: value.breathingStatus || 'normal',
    timeSinceIncident: value.timeSinceIncident || null,
    notes: value.notes.trim() || null,
    location: {
      lat: typeof location?.lat === 'number' ? location.lat : null,
      lng: typeof location?.lng === 'number' ? location.lng : null,
      address: location?.address || null,
    },
    selectedHospital: selectedHospital
      ? {
          placeId: selectedHospital.placeId || null,
          name: selectedHospital.name || null,
          address: selectedHospital.address || null,
          phone:
            typeof selectedHospital.phone === 'string' ? selectedHospital.phone : null,
          lat: typeof selectedHospital.lat === 'number' ? selectedHospital.lat : null,
          lng: typeof selectedHospital.lng === 'number' ? selectedHospital.lng : null,
        }
      : null,
    timestamp: new Date().toISOString(),
    derivedSeverity: deriveSeverityFromTriage(value),
  }
}

export function buildInjuryDetailsFromTriage(value: TriageFormState) {
  const symptoms: string[] = []

  if (value.bleedingLevel === 'heavy') symptoms.push('heavy_bleeding')
  if (value.consciousness === 'unconscious') symptoms.push('not_responding')
  if (value.breathingStatus === 'difficulty' || value.breathingStatus === 'not_breathing') {
    symptoms.push('breathing_difficulty')
  }

  switch (value.injuryType) {
    case 'drowning':
      return {
        injuryType: 'drowning',
        description: 'Possible submersion injury with urgent airway support needs.',
        symptoms,
      }
    case 'road_accident':
      return {
        injuryType: 'road_accident',
        description: 'Road collision reported with trauma risk.',
        symptoms,
      }
    case 'fall':
      return {
        injuryType: 'fall_injury',
        description: 'Fall-related injury with possible fracture or internal trauma.',
        symptoms,
      }
    case 'burn':
      return {
        injuryType: 'burns',
        description: 'Thermal burn injury reported.',
        symptoms,
      }
    case 'heart_issue':
      return {
        injuryType: 'heart_attack',
        description: 'Heart issue or chest pain reported.',
        symptoms: [...symptoms, 'chest_pain'],
      }
    case 'unconscious':
      return {
        injuryType: 'other',
        description: 'Patient reported unconscious and requires urgent evaluation.',
        symptoms: [...symptoms, 'not_responding'],
      }
    default:
      return {
        injuryType: 'other',
        description: 'General emergency requiring urgent assistance.',
        symptoms,
      }
  }
}
