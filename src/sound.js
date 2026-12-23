// Generate filtered engine rumble and an impact burst without audio files.
let audio, gain, filter
export function soundOn() {
  if (!audio) {
    audio = new AudioContext()
    gain = audio.createGain()
    gain.gain.value = 0
    filter = audio.createBiquadFilter()
    const source = audio.createBufferSource()
    const buffer = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate)
    const samples = buffer.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    source.buffer = buffer
    source.loop = true
    source.connect(filter).connect(gain).connect(audio.destination)
    source.start()
  }
  audio.resume()
}
export function soundLevel(power, blast) {
  if (!audio) return
  filter.frequency.setTargetAtTime(200 + power*390 + blast*1400, audio.currentTime, 0.04)
  gain.gain.setTargetAtTime(0.59*power + 1.3*blast, audio.currentTime, 0.035)
}
