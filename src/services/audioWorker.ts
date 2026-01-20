// Web Worker for audio decoding and processing
// Handles Base64 -> Int16 -> Float32 conversion off the main thread

self.onmessage = (e: MessageEvent) => {
  const { base64, buffer, id } = e.data;

  try {
    let dataInt16: Int16Array;

    if (buffer) {
      // Direct Binary Input (Uint8Array or ArrayBuffer)
      // Assume input is raw PCM Int16 bytes (Little Endian)
      const rawBuffer = buffer instanceof Uint8Array ? buffer.buffer : buffer;
      dataInt16 = new Int16Array(rawBuffer);
    } else if (base64) {
      // Legacy Base64 Input
      const binaryString = atob(base64);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      dataInt16 = new Int16Array(bytes.buffer);
    } else {
      throw new Error("No audio data provided (buffer or base64)");
    }

    // Convert Raw PCM (Int16) to Float32
    // We create a NEW Float32Array to transfer back
    const float32Data = new Float32Array(dataInt16.length);

    // Normalize Int16 to Float32 [-1.0, 1.0]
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
