import type { TriageFormState } from '@/types/triage'

type HospitalCandidate = {
  placeId?: string | null
  name?: string | null
  address?: string | null
  vicinity?: string | null
  phone?: string | null
  lat?: number | null
  lng?: number | null
  distanceKm?: number
}

export type HospitalCompareMode = 'best_fit' | 'shortest_distance'

export type RankedHospital<T extends HospitalCandidate = HospitalCandidate> = T & {
  matchScore: number
  reason: string
  etaMinutes: number | null
  hasPhone: boolean
}

function normalizeText(value: string | null | undefined) {
  return String(value || '')
    .trim()
    .toLowerCase()
}

function containsAny(text: string, words: string[]) {
  return words.some((word) => text.includes(word))
}

function getInjuryKeywords(triage: Pick<TriageFormState, 'injuryType' | 'bleedingLevel' | 'breathingStatus' | 'consciousness'>) {
  const injuryKeywords = ['emergency', 'hospital']
  const reasons: string[] = []

  if (triage.injuryType === 'road_accident' || triage.injuryType === 'fall' || triage.bleedingLevel === 'heavy') {
    injuryKeywords.push('trauma', 'orthopedic', 'ortho', 'accident', 'critical')
    reasons.push('better trauma support')
  }

  if (triage.injuryType === 'heart_issue') {
    injuryKeywords.push('cardiac', 'cardio', 'heart')
    reasons.push('stronger cardiac care')
  }

  if (triage.injuryType === 'burn') {
    injuryKeywords.push('burn', 'plastic', 'critical')
    reasons.push('burn management support')
  }

  if (
    triage.injuryType === 'drowning' ||
    triage.injuryType === 'unconscious' ||
    triage.breathingStatus === 'difficulty' ||
    triage.breathingStatus === 'not_breathing' ||
    triage.consciousness === 'unconscious'
  ) {
    injuryKeywords.push('emergency', 'multi', 'speciality', 'specialty', 'icu', 'critical')
    reasons.push('critical care response')
  }

  if (reasons.length === 0) {
    reasons.push('shortest reliable emergency access')
  }

  return {
    keywords: Array.from(new Set(injuryKeywords)),
    reasonSummary: reasons.join(', '),
  }
}

export function rankHospitalsForTriage<T extends HospitalCandidate>(
  hospitals: T[],
  triage: Pick<TriageFormState, 'injuryType' | 'bleedingLevel' | 'breathingStatus' | 'consciousness'> | null | undefined,
  mode: HospitalCompareMode = 'best_fit',
): RankedHospital<T>[] {
  const safeHospitals = Array.isArray(hospitals) ? hospitals : []
  const safeTriage = triage || {
    injuryType: '',
    bleedingLevel: '',
    breathingStatus: '',
    consciousness: '',
  }
  const { keywords, reasonSummary } = getInjuryKeywords(safeTriage)

  return safeHospitals
    .map((hospital) => {
      const distanceKm = typeof hospital.distanceKm === 'number' ? hospital.distanceKm : Number.POSITIVE_INFINITY
      const text = normalizeText(`${hospital.name || ''} ${hospital.address || ''} ${hospital.vicinity || ''}`)
      const hasPhone = Boolean(String(hospital.phone || '').trim())
      const keywordMatches = keywords.filter((keyword) => text.includes(keyword)).length
      const emergencyBonus = containsAny(text, ['emergency', 'multi', 'speciality', 'specialty', 'critical']) ? 2 : 0
      const distanceScore = Number.isFinite(distanceKm) ? Math.max(0, 40 - distanceKm * 6) : 0
      const phoneScore = hasPhone ? 1 : 0
      const fitScore = keywordMatches * 6 + emergencyBonus + distanceScore + phoneScore
      const etaMinutes = Number.isFinite(distanceKm) ? Math.max(1, Math.ceil((distanceKm / 30) * 60)) : null
      const reason =
        mode === 'shortest_distance'
          ? Number.isFinite(distanceKm)
            ? `Shortest route option at ${distanceKm.toFixed(1)} km.`
            : 'Shortest route comparison is still loading.'
          : keywordMatches > 0
            ? `Recommended for this case because it appears suited for ${reasonSummary}.`
            : Number.isFinite(distanceKm)
              ? `Good emergency fallback with quick access at ${distanceKm.toFixed(1)} km.`
              : 'Emergency support suitability is still loading.'

      return {
        ...hospital,
        matchScore: mode === 'shortest_distance' ? distanceScore + phoneScore : fitScore,
        reason,
        etaMinutes,
        hasPhone,
      }
    })
    .sort((a, b) => {
      if (mode === 'shortest_distance') {
        return (a.distanceKm ?? Number.POSITIVE_INFINITY) - (b.distanceKm ?? Number.POSITIVE_INFINITY)
      }
      if (b.matchScore !== a.matchScore) {
        return b.matchScore - a.matchScore
      }
      return (a.distanceKm ?? Number.POSITIVE_INFINITY) - (b.distanceKm ?? Number.POSITIVE_INFINITY)
    })
}
