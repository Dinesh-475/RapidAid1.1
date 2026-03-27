'use client'

let audioContextSingleton: AudioContext | null = null

function getAudioContext() {
  if (typeof window === 'undefined') return null
  const AudioContextCtor =
    window.AudioContext ||
    (window as Window & typeof globalThis & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioContextCtor) return null

  if (!audioContextSingleton) {
    audioContextSingleton = new AudioContextCtor()
  }

  return audioContextSingleton
}

export async function primeEmergencyAudio() {
  const context = getAudioContext()
  if (!context) return false

  if (context.state === 'suspended') {
    await context.resume()
  }

  return true
}

export async function playEmergencyBeep({
  repeat = 3,
  durationMs = 220,
  gapMs = 90,
  frequency = 880,
}: {
  repeat?: number
  durationMs?: number
  gapMs?: number
  frequency?: number
} = {}) {
  const context = getAudioContext()
  if (!context) return false

  if (context.state === 'suspended') {
    await context.resume()
  }

  const now = context.currentTime
  const gain = context.createGain()
  gain.connect(context.destination)
  gain.gain.value = 0

  for (let index = 0; index < repeat; index += 1) {
    const oscillator = context.createOscillator()
    oscillator.type = 'square'
    oscillator.frequency.value = frequency + index * 24
    oscillator.connect(gain)

    const startAt = now + index * (durationMs + gapMs) / 1000
    const stopAt = startAt + durationMs / 1000

    gain.gain.setValueAtTime(0.0001, startAt)
    gain.gain.exponentialRampToValueAtTime(0.22, startAt + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, stopAt)

    oscillator.start(startAt)
    oscillator.stop(stopAt)
  }

  return true
}
