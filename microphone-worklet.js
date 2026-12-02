class WordIsleMicrophone extends AudioWorkletProcessor {
  constructor() {
    super();
    this.targetRate = 16000;
    this.ratio = (typeof sampleRate === 'number' && sampleRate > 0 ? sampleRate : 16000) / this.targetRate;
    this.buffer = new Float32Array(1600);
    this.used = 0;
    this.phase = 0;
    this.prevSample = 0;
  }
  pushSample(value) {
    this.buffer[this.used++] = value;
    if (this.used === this.buffer.length) {
      this.port.postMessage(this.buffer, [this.buffer.buffer]);
      this.buffer = new Float32Array(1600);
      this.used = 0;
    }
  }
  process(inputs) {
    const channels = inputs[0];
    if (!channels || !channels[0]) return true;
    const len = channels[0].length, chCount = channels.length;
    if (Math.abs(this.ratio - 1) < 1e-4) {
      for (let i = 0; i < len; i++) {
        let sample = 0;
        for (let j = 0; j < chCount; j++) sample += channels[j][i];
        this.pushSample(sample / chCount);
      }
      return true;
    }
    // 兼容 44.1kHz / 48kHz 等固定采样率声卡或蓝牙耳机：线性插值重采样至 16kHz
    let pos = this.phase;
    while (pos < len) {
      const idx = Math.floor(pos);
      const frac = pos - idx;
      let s0 = 0, s1 = 0;
      if (idx < 0) {
        s0 = this.prevSample;
      } else {
        for (let j = 0; j < chCount; j++) s0 += channels[j][idx];
        s0 /= chCount;
      }
      const nextIdx = Math.min(idx + 1, len - 1);
      for (let j = 0; j < chCount; j++) s1 += channels[j][nextIdx];
      s1 /= chCount;
      this.pushSample(s0 + (s1 - s0) * frac);
      pos += this.ratio;
    }
    let last = 0;
    for (let j = 0; j < chCount; j++) last += channels[j][len - 1];
    this.prevSample = last / chCount;
    this.phase = pos - len;
    return true;
  }
}
registerProcessor('wordisle-microphone', WordIsleMicrophone);
