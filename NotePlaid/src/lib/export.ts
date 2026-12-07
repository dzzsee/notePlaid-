import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { formatDateTime } from './format';
import type { ChecklistItem, Note } from './types';

export type ExportFormat = 'markdown' | 'pdf';

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const safeFileName = (s: string) => (s.trim() || 'Untitled').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 60);

function checklistMarkdown(items: ChecklistItem[]): string {
  return items.map((i) => `- [${i.done ? 'x' : ' '}] ${i.text}`).join('\n');
}

/** The note as Markdown. Text notes keep their lines; checklists become task items. */
export function noteToMarkdown(note: Note): string {
  const header = `# ${note.title.trim() || 'Untitled'}\n\n*Updated ${formatDateTime(note.updatedAt)}*\n`;
  const content = note.checklist ? checklistMarkdown(note.checklist) : note.body.trimEnd();
  return `${header}\n${content}\n`;
}

/** The note as a simple HTML page, used to render the PDF. */
export function noteToHtml(note: Note): string {
  const title = escapeHtml(note.title.trim() || 'Untitled');
  const body = note.checklist
    ? `<ul class="check">${note.checklist
        .map((i) => `<li>${i.done ? '☑' : '☐'} <span class="${i.done ? 'done' : ''}">${escapeHtml(i.text)}</span></li>`)
        .join('')}</ul>`
    : `<p>${escapeHtml(note.body).replace(/\n/g, '<br/>')}</p>`;
  return `<!doctype html><html><head><meta charset="utf-8"/>
<style>
  body { font-family: -apple-system, Helvetica, Arial, sans-serif; color: #111; padding: 24px; }
  h1 { font-size: 26px; margin-bottom: 4px; }
  .meta { color: #777; font-size: 12px; margin-bottom: 20px; }
  p, li { font-size: 16px; line-height: 1.5; }
  ul.check { list-style: none; padding-left: 0; }
  .done { text-decoration: line-through; color: #777; }
</style></head>
<body>
  <h1>${title}</h1>
  <div class="meta">Updated ${escapeHtml(formatDateTime(note.updatedAt))}</div>
  ${body}
</body></html>`;
}

/** Writes the note to a file in the cache and opens the system share sheet. */
export async function exportNote(note: Note, format: ExportFormat): Promise<void> {
  const base = safeFileName(note.title);
  if (format === 'markdown') {
    const file = new File(Paths.cache, `${base}.md`);
    file.create({ overwrite: true });
    await file.write(noteToMarkdown(note));
    await Sharing.shareAsync(file.uri, { mimeType: 'text/markdown', UTI: 'net.daringfireball.markdown', dialogTitle: note.title || 'Note' });
    return;
  }
  const { uri } = await Print.printToFileAsync({ html: noteToHtml(note) });
  // printToFileAsync names the file itself; share it under the note's title.
  const named = new File(Paths.cache, `${base}.pdf`);
  if (named.exists) named.delete();
  new File(uri).copy(named);
  await Sharing.shareAsync(named.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: note.title || 'Note' });
}
