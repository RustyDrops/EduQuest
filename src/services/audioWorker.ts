// Web Worker for audio decoding and processing
// Handles Base64 -> Int16 -> Float32 conversion off the main thread

self.onmessage = (e: MessageEvent) => {
  const { base64, id } = e.data;

  try {
    // Decode Base64
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    // Convert Raw PCM (Int16) to Float32
    const dataInt16 = new Int16Array(bytes.buffer);
    const float32Data = new Float32Array(dataInt16.length);

    // Normalize Int16 to Float32 [-1.0, 1.0]
    // Multiplication is generally faster than division
    const factor = 1.0 / 32768.0;
    for (let i = 0; i < dataInt16.length; i++) {
      float32Data[i] = dataInt16[i] * factor;
    }

    // Transfer the Float32Array buffer back to the main thread
    self.postMessage(
      { id, pcmData: float32Data },
      { transfer: [float32Data.buffer] }
    );
  } catch (error) {
    self.postMessage({ id, error: String(error) });
  }
};
