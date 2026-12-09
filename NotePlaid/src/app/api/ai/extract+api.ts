// Server-only route: pulls plain text out of a study file (PDF, Word, TXT, Markdown).
import { rejectUnknownClient } from '../../../server/auth';
import { unzipSync, strFromU8 } from 'fflate';
import { extractText, getDocumentProxy } from 'unpdf';

const MAX_BYTES = 20 * 1024 * 1024;
const MAX_CHARS = 60_000;

/** .docx is a zip; the body text lives in word/document.xml. */
function docxText(bytes: Uint8Array): string {
  const xml = unzipSync(bytes)['word/document.xml'];
  if (!xml) throw new Error('This Word file has no readable text.');
  return strFromU8(xml)
    .replace(/<\/w:p>/g, '\n')
    .replace(/<w:tab\/>/g, '\t')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

export async function POST(request: Request): Promise<Response> {
  const denied = rejectUnknownClient(request);
  if (denied) return denied;
  let form: { get(name: string): unknown };
  try {
    form = (await request.formData()) as unknown as typeof form;
  } catch {
    return Response.json({ error: 'Expected multipart form data with a "file" field.' }, { status: 400 });
  }
  const file = form.get('file');
  const name = String(form.get('name') ?? '').toLowerCase();
  if (!(file instanceof Blob) || file.size === 0) return Response.json({ error: 'Missing file.' }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: 'The file is larger than 20 MB.' }, { status: 413 });

  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    let text: string;
    if (name.endsWith('.pdf')) {
      const pdf = await getDocumentProxy(bytes);
      text = (await extractText(pdf, { mergePages: true })).text;
    } else if (name.endsWith('.docx')) {
      text = docxText(bytes);
    } else if (/\.(txt|md|markdown|csv)$/.test(name)) {
      text = new TextDecoder().decode(bytes);
    } else {
      return Response.json({ error: 'Unsupported file type. Use PDF, Word (.docx), TXT or Markdown.' }, { status: 415 });
    }
    text = text.replace(/\n{3,}/g, '\n\n').trim();
    if (!text) return Response.json({ error: 'No text found. If it is a scan, add it as a photo instead.' }, { status: 422 });
    return Response.json({ text: text.slice(0, MAX_CHARS), truncated: text.length > MAX_CHARS });
  } catch (e) {
    return Response.json({ error: (e as Error).message || 'Could not read the file.' }, { status: 422 });
  }
}
