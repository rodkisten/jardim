/** Frame-energy adaptive gain for 48 kHz mono. Not a speech classifier. */
export function adaptiveVoiceGain(
  input: Float32Array,
  targetDb = -20,
  maxDb = 24,
) {
  const output = new Float32Array(input.length)
  const frame = 960
  let gain = 1
  const max = 10 ** (Math.max(0, Math.min(30, maxDb)) / 20)
  const target = 10 ** (Math.max(-30, Math.min(-12, targetDb)) / 20)
  for (let start = 0; start < input.length; start += frame) {
    const end = Math.min(input.length, start + frame)
    let sum = 0
    for (let i = start; i < end; i++) sum += input[i]! ** 2
    const rms = Math.sqrt(sum / (end - start))
    const desired =
      rms > 0.001 ? Math.max(0.25, Math.min(max, target / rms)) : 1
    const coefficient = Math.exp(-1 / (48000 * (desired < gain ? 0.025 : 0.6)))
    for (let i = start; i < end; i++) {
      gain = desired + (gain - desired) * coefficient
      output[i] = input[i]! * gain
    }
  }
  return output
}
