// A dialog whose text can be longer than the window: its words, and the code a product would write for it.
import type { Usage } from '../lib/exampleSettings';

export interface DialogWords { open: string; title: string; name: string; value: string; error: string; errorLabel: string; cancel: string; save: string; line: (n: number) => string }

export const DIALOG_WORDS: Record<'en' | 'ja', DialogWords> = {
  en: {
    open: 'Open the dialog', title: 'Save a copy of this case', name: 'Name', value: 'Braking case', error: 'A case with this name is there already.', errorLabel: 'Error', cancel: 'Cancel', save: 'Save',
    line: (n) => `Part ${n} is copied with its claims, its evidence and the notes that reviewers left on it.`,
  },
  ja: {
    open: 'ダイアログを開く', title: 'このケースのコピーを保存', name: '名前', value: 'ブレーキのケース', error: '同じ名前のケースがすでにあります。', errorLabel: 'エラー', cancel: 'キャンセル', save: '保存',
    line: (n) => `第${n}部は、主張、証拠、レビュー担当者が残したメモとともにコピーされます。`,
  },
};

export function longDialogUsage(refused: boolean): Usage {
  const w = DIALOG_WORDS.en;
  return {
    react: `import { useState } from 'react';
import { Button, Dialog, Field } from '@assurance-forge/datum-react';

export function SaveCopy({ parts }: { parts: string[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>${w.open}</Button>
      <Dialog title="${w.title}" open={open} onOpenChange={setOpen}
        actions={(close) => <><Button onClick={close}>${w.cancel}</Button><Button variant="primary" onClick={close}>${w.save}</Button></>}>
        <Field label="${w.name}" defaultValue="${w.value}"${refused ? ` error="${w.error}"` : ''} />
        {parts.map((part) => <p key={part}>{part}</p>)}
      </Dialog>
    </>
  );
}`,
    html: `<button type="button" class="datum-button" onclick="document.getElementById('save-copy').showModal()">${w.open}</button>
<dialog class="datum-dialog" id="save-copy" aria-labelledby="save-copy-title">
  <div class="datum-dialog-content">
    <h2 class="datum-dialog-title" id="save-copy-title">${w.title}</h2>
    <!-- A Tab stop with a name, so a key can scroll it. Leave the three attributes out where the text always fits. -->
    <div class="datum-dialog-body" tabindex="0" role="group" aria-labelledby="save-copy-title">
      <div class="datum-field">
        <label class="datum-field-label" for="save-copy-name">${w.name}</label>
        <div class="datum-input-group">
          <input id="save-copy-name" class="datum-input" value="${w.value}"${refused ? ' aria-invalid="true" aria-describedby="save-copy-error"' : ''} autofocus>
        </div>${refused ? `
        <p class="datum-field-message" id="save-copy-error" data-tone="error"><strong>${w.errorLabel}:</strong> ${w.error}</p>` : ''}
      </div>
      <p>${w.line(1)}</p>
    </div>
    <form method="dialog" class="datum-dialog-actions">
      <button class="datum-button">${w.cancel}</button>
      <button class="datum-button" data-variant="primary">${w.save}</button>
    </form>
  </div>
</dialog>`,
  };
}
