/// <reference types="node" />
// Solo servidor: reconocimiento de voz contra el ASR Riva alojado por NVIDIA, por gRPC.
// Usa el http2 de Node y un codificador protobuf escrito a mano, así que no hacen falta paquetes
// extra ni archivos .proto. No lo importes nunca desde el código de la app.
//
// Contrato del protocolo (nvidia.riva.asr.RivaSpeechRecognition/Recognize):
//   RecognizeRequest  { RecognitionConfig config = 1; bytes audio = 2; }
//   RecognitionConfig { AudioEncoding encoding = 1; int32 sample_rate_hertz = 2; string language_code = 3;
//                       int32 max_alternatives = 4; int32 audio_channel_count = 7; bool enable_automatic_punctuation = 11; }
//   RecognizeResponse { repeated SpeechRecognitionResult results = 1; }
//   SpeechRecognitionResult { repeated SpeechRecognitionAlternative alternatives = 1; }
//   SpeechRecognitionAlternative { string transcript = 1; }
import http2 from 'node:http2';

const LINEAR_PCM = 1;

export type RivaOptions = {
  apiKey: string;
  functionId: string;
  languageCode: string;
  /** host:puerto, p. ej. grpc.nvcf.nvidia.com:443 */
  server: string;
  timeoutMs?: number;
};

// ---------- escritor protobuf mínimo ----------

function varint(n: number): Buffer {
  const out: number[] = [];
  let v = n >>> 0;
  while (v > 0x7f) {
    out.push((v & 0x7f) | 0x80);
    v >>>= 7;
  }
  out.push(v);
  return Buffer.from(out);
}

const tag = (field: number, wire: number) => varint((field << 3) | wire);
const intField = (field: number, value: number) => Buffer.concat([tag(field, 0), varint(value)]);
const bytesField = (field: number, value: Buffer) => Buffer.concat([tag(field, 2), varint(value.length), value]);

// ---------- lector protobuf mínimo ----------

type Field = { field: number; wire: number; value: number | Buffer };

function readVarint(buf: Buffer, pos: number): [number, number] {
  let result = 0;
  let shift = 0;
  let byte: number;
  do {
    byte = buf[pos++];
    result += (byte & 0x7f) * 2 ** shift;
    shift += 7;
  } while (byte & 0x80);
  return [result, pos];
}

function readFields(buf: Buffer): Field[] {
  const fields: Field[] = [];
  let pos = 0;
  while (pos < buf.length) {
    const [key, p1] = readVarint(buf, pos);
    pos = p1;
    const field = Math.floor(key / 8);
    const wire = key & 7;
    if (wire === 0) {
      const [v, p2] = readVarint(buf, pos);
      fields.push({ field, wire, value: v });
      pos = p2;
    } else if (wire === 2) {
      const [len, p2] = readVarint(buf, pos);
      fields.push({ field, wire, value: buf.subarray(p2, p2 + len) });
      pos = p2 + len;
    } else if (wire === 5) {
      pos += 4;
    } else if (wire === 1) {
      pos += 8;
    } else {
      break; // tipo de wire desconocido; se para en vez de leer mal
    }
  }
  return fields;
}

const subMessages = (buf: Buffer, field: number) =>
  readFields(buf)
    .filter((f) => f.field === field && f.wire === 2)
    .map((f) => f.value as Buffer);

// ---------- WAV ----------

export type Pcm = { sampleRate: number; channels: number; data: Buffer };

/** Saca las muestras PCM y el formato de un archivo RIFF/WAVE. */
export function parseWav(file: Buffer): Pcm {
  if (file.toString('ascii', 0, 4) !== 'RIFF' || file.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('Audio must be a WAV file (16-bit mono PCM).');
  }
  let pos = 12;
  let sampleRate = 0;
  let channels = 0;
  let bits = 0;
  let format = 0;
  let data: Buffer | null = null;
  while (pos + 8 <= file.length) {
    const id = file.toString('ascii', pos, pos + 4);
    const size = file.readUInt32LE(pos + 4);
    const body = pos + 8;
    if (id === 'fmt ') {
      format = file.readUInt16LE(body);
      channels = file.readUInt16LE(body + 2);
      sampleRate = file.readUInt32LE(body + 4);
      bits = file.readUInt16LE(body + 14);
    } else if (id === 'data') {
      // Algunas grabadoras escriben un tamaño provisional; entonces se usa "el resto del archivo".
      const end = size > 0 && body + size <= file.length ? body + size : file.length;
      data = file.subarray(body, end);
      break;
    }
    pos = body + size + (size % 2);
  }
  // 1 = PCM, 0xFFFE = WAVE_FORMAT_EXTENSIBLE (iOS también lo usa para PCM).
  if (!data || (format !== 1 && format !== 0xfffe) || bits !== 16) {
    throw new Error(`Unsupported WAV (format ${format}, ${bits}-bit). Use 16-bit PCM.`);
  }
  return { sampleRate, channels, data };
}

// ---------- llamada gRPC ----------

export async function recognize(pcm: Pcm, opts: RivaOptions): Promise<string> {
  const config = Buffer.concat([
    intField(1, LINEAR_PCM),
    intField(2, pcm.sampleRate),
    bytesField(3, Buffer.from(opts.languageCode, 'utf8')),
    intField(4, 1),
    intField(7, pcm.channels),
    intField(11, 1),
  ]);
  const message = Buffer.concat([bytesField(1, config), bytesField(2, pcm.data)]);

  // Trama gRPC: 1 byte de "comprimido" + 4 bytes de longitud big-endian + mensaje.
  const frame = Buffer.alloc(5 + message.length);
  frame.writeUInt8(0, 0);
  frame.writeUInt32BE(message.length, 1);
  message.copy(frame, 5);

  const timeoutMs = opts.timeoutMs ?? 120_000;
  const session = http2.connect(`https://${opts.server}`);

  try {
    const body = await new Promise<Buffer>((resolve, reject) => {
      const chunks: Buffer[] = [];
      let status: string | undefined;
      let statusMessage = '';
      const timer = setTimeout(() => reject(new Error('Speech recognition timed out.')), timeoutMs);

      session.on('error', (e) => {
        clearTimeout(timer);
        reject(e);
      });

      const req = session.request({
        ':method': 'POST',
        ':path': '/nvidia.riva.asr.RivaSpeechRecognition/Recognize',
        'content-type': 'application/grpc',
        te: 'trailers',
        'grpc-timeout': `${Math.ceil(timeoutMs / 1000)}S`,
        'function-id': opts.functionId,
        authorization: `Bearer ${opts.apiKey}`,
      });

      const readStatus = (h: http2.IncomingHttpHeaders) => {
        if (h['grpc-status'] !== undefined) status = String(h['grpc-status']);
        if (h['grpc-message']) statusMessage = decodeURIComponent(String(h['grpc-message']));
      };
      req.on('response', readStatus); // aquí llegan los errores "trailers-only"
      req.on('trailers', readStatus);
      req.on('data', (c: Buffer) => chunks.push(c));
      req.on('error', (e) => {
        clearTimeout(timer);
        reject(e);
      });
      req.on('end', () => {
        clearTimeout(timer);
        if (status && status !== '0') reject(new Error(`ASR error ${status}: ${statusMessage || 'unknown'}`));
        else resolve(Buffer.concat(chunks));
      });
      req.end(frame);
    });

    // Se desempaquetan las tramas gRPC y se leen results → alternatives[0].transcript.
    const parts: string[] = [];
    let pos = 0;
    while (pos + 5 <= body.length) {
      const len = body.readUInt32BE(pos + 1);
      const msg = body.subarray(pos + 5, pos + 5 + len);
      pos += 5 + len;
      for (const result of subMessages(msg, 1)) {
        const [first] = subMessages(result, 1);
        const [text] = first ? subMessages(first, 1) : [];
        if (text?.length) parts.push(text.toString('utf8').trim());
      }
    }
    return parts.filter(Boolean).join(' ');
  } finally {
    session.close();
  }
}
