import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildTriagePayload,
  createInitialTriageFormState,
  deriveSeverityFromTriage,
  isTriageFormValid,
  validateTriageForm,
} from './triage.ts'

test('triage validation rejects missing required fields', () => {
  const state = createInitialTriageFormState()
  const errors = validateTriageForm(state)

  assert.equal(errors.gender, 'Gender is required.')
  assert.equal(errors.approximateAge, 'Approximate age is required.')
  assert.equal(errors.injuryType, 'Injury type is required.')
  assert.equal(isTriageFormValid(state), false)
})

test('triage validation accepts a complete emergency form', () => {
  const state = {
    gender: 'male',
    approximateAge: '32',
    injuryType: 'road_accident',
    bleedingLevel: 'heavy',
    consciousness: 'semi_conscious',
    breathingStatus: 'difficulty',
    timeSinceIncident: 'lt_10m',
    notes: 'Pinned under bike.',
  }

  assert.deepEqual(validateTriageForm(state), {})
  assert.equal(isTriageFormValid(state), true)
})

test('derived severity escalates severe bleeding and breathing problems', () => {
  const state = {
    gender: 'female',
    approximateAge: '28',
    injuryType: 'road_accident',
    bleedingLevel: 'heavy',
    consciousness: 'conscious',
    breathingStatus: 'difficulty',
    timeSinceIncident: 'just_now',
    notes: '',
  }

  assert.equal(deriveSeverityFromTriage(state), 'high')
})

test('payload builder preserves hospital and location snapshots', () => {
  const payload = buildTriagePayload({
    value: {
      gender: 'other',
      approximateAge: '41',
      injuryType: 'burn',
      bleedingLevel: 'minor',
      consciousness: 'conscious',
      breathingStatus: 'normal',
      timeSinceIncident: 'between_10_30m',
      notes: 'Burn from kitchen fire.',
    },
    location: { lat: 12.91, lng: 77.59, address: 'Bengaluru' },
    selectedHospital: {
      placeId: 'hospital_1',
      name: 'City Hospital',
      address: 'MG Road',
      lat: 12.92,
      lng: 77.6,
    },
  })

  assert.equal(payload.selectedHospital?.name, 'City Hospital')
  assert.equal(payload.location.lat, 12.91)
  assert.equal(payload.derivedSeverity, 'low')
})
