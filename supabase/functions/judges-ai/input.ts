// Bound both chat and speech even if the transport does not provide Content-Length.
export async function readBounded(request: Request, limit: number) {
  if (Number(request.headers.get('content-length')) > limit || !request.body) return;
  const reader = request.body.getReader();
  const parts = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        return;
      }
      parts.push(value);
    }
    return await new Blob(parts).arrayBuffer();
  } catch {
    return;
  } finally {
    reader.releaseLock();
  }
}

// Accept only raw 16 kHz mono signed little-endian PCM. Frame count limits billable duration.
function wav(pcm: ArrayBuffer) {
  const header = new DataView(new ArrayBuffer(44));
  header.setUint32(0, 0x52494646); // RIFF
  header.setUint32(4, 36 + pcm.byteLength, true);
  header.setUint32(8, 0x57415645); // WAVE
  header.setUint32(12, 0x666d7420); // fmt
  header.setUint32(16, 16, true);
  header.setUint16(20, 1, true);
  header.setUint16(22, 1, true);
  header.setUint32(24, 16000, true);
  header.setUint32(28, 32000, true);
  header.setUint16(32, 2, true);
  header.setUint16(34, 16, true);
  header.setUint32(36, 0x64617461); // data
  header.setUint32(40, pcm.byteLength, true);
  return new Blob([header.buffer, pcm], { type: 'audio/wav' });
}

// Keep the API key, fixed model and file name server-side. No chat or calendar data.
export function audioForm(pcm: ArrayBuffer) {
  const form = new FormData();
  form.set('model', 'gpt-transcribe');
  form.set('file', wav(pcm), 'dictation.wav');
  return form;
}
