'use client'

import { useEffect, useMemo } from 'react'
import {
  TRIAGE_BLEEDING_OPTIONS,
  TRIAGE_BREATHING_OPTIONS,
  TRIAGE_CONSCIOUSNESS_OPTIONS,
  TRIAGE_GENDER_OPTIONS,
  TRIAGE_INJURY_OPTIONS,
  TRIAGE_TIME_OPTIONS,
  buildTriageSummary,
  isTriageFormValid,
  validateTriageForm,
} from '@/lib/triage'
import type { TriageFormState } from '@/types/triage'

interface TriageFormProps {
  value: TriageFormState
  onChange: (nextValue: TriageFormState) => void
  onValidChange?: (isValid: boolean) => void
  showErrors?: boolean
}

export function TriageForm({
  value,
  onChange,
  onValidChange,
  showErrors = false,
}: TriageFormProps) {
  const errors = useMemo(() => validateTriageForm(value), [value])

  useEffect(() => {
    onValidChange?.(isTriageFormValid(value))
  }, [onValidChange, value])

  const updateField = <K extends keyof TriageFormState>(field: K, nextValue: TriageFormState[K]) => {
    onChange({
      ...value,
      [field]: nextValue,
    })
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="font-dm-sans text-xs uppercase tracking-[0.22em] text-white/55">
          Patient details & triage
        </p>
        <p className="mt-2 text-sm leading-6 text-white/75">{buildTriageSummary(value)}</p>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-dm-sans text-white/88">Are you helping someone else?</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            { value: false, label: 'No, this is for me' },
            { value: true, label: 'Yes, I am helping someone' },
          ].map((option) => (
            <button
              key={String(option.value)}
              type="button"
              onClick={() => updateField('helpingSomeoneElse', option.value)}
              className={`rounded-xl border px-4 py-3 text-left text-sm transition ${
                value.helpingSomeoneElse === option.value
                  ? 'border-sky-400/40 bg-sky-400/10 text-white'
                  : 'border-white/10 bg-white/[0.03] text-white/75 hover:border-white/20'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
        {value.helpingSomeoneElse ? (
          <p className="text-xs leading-5 text-amber-200/85">
            RapidAid will pin the current scene location so drivers and volunteers can still reach the injured person
            even if the reporter moves away later.
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <p className="text-sm font-dm-sans text-white/88">Patient gender</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {TRIAGE_GENDER_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => updateField('gender', option.value)}
              className={`rounded-xl border px-4 py-3 text-left text-sm transition ${
                value.gender === option.value
                  ? 'border-red-400/40 bg-red-400/10 text-white'
                  : 'border-white/10 bg-white/[0.03] text-white/75 hover:border-white/20'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
        {showErrors && errors.gender ? <p className="text-xs text-red-300">{errors.gender}</p> : null}
      </div>

      <div className="space-y-2">
        <label htmlFor="triage-age" className="text-sm font-dm-sans text-white/88">
          Approximate age
        </label>
        <input
          id="triage-age"
          type="number"
          min={0}
          max={120}
          value={value.approximateAge}
          onChange={(event) => updateField('approximateAge', event.target.value)}
          className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none focus:border-white/25"
        />
        {showErrors && errors.approximateAge ? (
          <p className="text-xs text-red-300">{errors.approximateAge}</p>
        ) : null}
      </div>

      <FormSelect
        id="triage-injury"
        label="Injury type"
        value={value.injuryType}
        options={TRIAGE_INJURY_OPTIONS}
        onChange={(next) => updateField('injuryType', next as TriageFormState['injuryType'])}
        error={showErrors ? errors.injuryType : ''}
      />

      <FormSelect
        id="triage-bleeding"
        label="Bleeding"
        value={value.bleedingLevel}
        options={TRIAGE_BLEEDING_OPTIONS}
        onChange={(next) => updateField('bleedingLevel', next as TriageFormState['bleedingLevel'])}
        error={showErrors ? errors.bleedingLevel : ''}
      />

      <FormSelect
        id="triage-consciousness"
        label="Consciousness level"
        value={value.consciousness}
        options={TRIAGE_CONSCIOUSNESS_OPTIONS}
        onChange={(next) => updateField('consciousness', next as TriageFormState['consciousness'])}
        error={showErrors ? errors.consciousness : ''}
      />

      <FormSelect
        id="triage-breathing"
        label="Breathing"
        value={value.breathingStatus}
        options={TRIAGE_BREATHING_OPTIONS}
        onChange={(next) => updateField('breathingStatus', next as TriageFormState['breathingStatus'])}
        error={showErrors ? errors.breathingStatus : ''}
      />

      <FormSelect
        id="triage-time"
        label="Time since incident"
        value={value.timeSinceIncident}
        options={TRIAGE_TIME_OPTIONS}
        onChange={(next) => updateField('timeSinceIncident', next as TriageFormState['timeSinceIncident'])}
        placeholder="Select if known"
      />

      <div className="space-y-2">
        <label htmlFor="triage-notes" className="text-sm font-dm-sans text-white/88">
          Additional notes
        </label>
        <textarea
          id="triage-notes"
          rows={4}
          value={value.notes}
          onChange={(event) => updateField('notes', event.target.value)}
          placeholder="Landmark, patient condition, access constraints, or anything responders should know."
          className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none focus:border-white/25"
        />
      </div>
    </div>
  )
}

function FormSelect({
  id,
  label,
  value,
  options,
  onChange,
  error,
  placeholder = 'Select an option',
}: {
  id: string
  label: string
  value: string
  options: ReadonlyArray<{ value: string; label: string }>
  onChange: (value: string) => void
  error?: string
  placeholder?: string
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-sm font-dm-sans text-white/88">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none focus:border-white/25"
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error ? <p className="text-xs text-red-300">{error}</p> : null}
    </div>
  )
}
