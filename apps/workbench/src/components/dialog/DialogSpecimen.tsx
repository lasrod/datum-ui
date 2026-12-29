import { useRef, useState } from 'react';
import { Button, Checkbox, Dialog, Field, Status, Table, type TableColumn } from '@assurance-forge/datum-react';
import { Block } from '../../lib/specimen';

// The lines of a file a product could not import, for a table in a dialog.
type RefusedLine = { id: string; line: string; element: string; reason: string };
const REFUSED: RefusedLine[] = [
  { id: 'r1', line: '12', element: 'ControlGoal', reason: 'It has no supertype' },
  { id: 'r2', line: '48', element: 'ReviewNote', reason: 'The name is used twice' },
];
const REFUSED_COLUMNS: TableColumn<RefusedLine>[] = [
  { id: 'line', header: 'Line', cell: (r) => r.line, width: '3rem', align: 'end' },
  { id: 'element', header: 'Element', cell: (r) => r.element, minWidth: '9rem', rowHeader: true },
  { id: 'reason', header: 'Reason', cell: (r) => r.reason, minWidth: '12rem' },
];

/**
 * What a button did, beside it in a dialog (decisions/0060): the code is really copied, and the result says
 * whether it was. A new key each time, so the same result twice is said twice.
 */
function CopyDemo() {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<{ copied: boolean; key: number } | null>(null);
  const copy = async () => {
    const copied = await navigator.clipboard.writeText('482 915').then(() => true, () => false);
    setResult((last) => ({ copied, key: (last?.key ?? 0) + 1 }));
  };
  return (
    <>
      <Button onClick={() => { setResult(null); setOpen(true); }}>Open dialog with a code</Button>
      <Dialog title="Connect an agent" open={open} onOpenChange={setOpen} actions={(close) => <Button onClick={close}>Close</Button>}>
        <p>Give this code to the agent when it asks for one.</p>
        <div className="datum-mono" style={{ fontSize: 'var(--datum-type-heading-size)', lineHeight: 'var(--datum-type-heading-line-height)' }}>482 915</div>
        <div className="datum-action-row">
          <Button onClick={() => void copy()}>Copy code</Button>
          <span className="datum-action-result" role="status">
            {result ? (
              <Status key={result.key} tone={result.copied ? 'success' : 'error'}>
                {result.copied ? 'Code copied.' : 'Could not copy. Select the code and copy it yourself.'}
              </Status>
            ) : null}
          </span>
        </div>
        <p>Demonstration: no agent is behind it.</p>
      </Dialog>
    </>
  );
}

function DialogDemo() {
  const [plain, setPlain] = useState(false);
  const [alert, setAlert] = useState(false);
  return (
    <div className="wb-row">
      <Button onClick={() => setPlain(true)}>Open dialog</Button>
      <Dialog title="Export scenario" open={plain} onOpenChange={setPlain}
        actions={(close) => <><Button onClick={close}>Cancel</Button><Button variant="primary" onClick={close}>Export</Button></>}>
        <Field label="File name" defaultValue="shibuya_crossing.xosc" />
      </Dialog>
      <Button variant="danger" onClick={() => setAlert(true)}>Open alert dialog</Button>
      <Dialog role="alertdialog" title="Delete Target 2?" open={alert} onOpenChange={setAlert}
        actions={(close) => <><Button onClick={close}>Cancel</Button><Button variant="danger" onClick={close}>Delete</Button></>}>
        <p>It is removed from the scene and the viewport. You can undo this.</p>
      </Dialog>
      <CopyDemo />
    </div>
  );
}

const VIEWS = ['Overview', 'Side', 'Cockpit'];

/**
 * Where a dialog's focus starts and returns (decisions/0055). Renaming starts on the field, and each view has
 * a dialog of its own, so one opens as another goes, and names what opened the first. Removing takes away the
 * button that opened it, and names the group it was in.
 */
function DialogFocusDemo() {
  const [views, setViews] = useState(VIEWS);
  const [renaming, setRenaming] = useState<number | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const rename = useRef<HTMLButtonElement>(null);
  return (
    <div ref={list} className="wb-surface wb-row" data-views-demo="">
      {views.map((view) => <Button key={view} onClick={() => setRemoving(view)}>Remove {view}…</Button>)}
      {views.length > 0
        ? <Button ref={rename} onClick={() => setRenaming(0)}>Rename views…</Button>
        : <Button onClick={() => setViews(VIEWS)}>Restore views</Button>}
      {renaming !== null && (
        <Dialog key={renaming} title={`Rename ${views[renaming]}`} open onOpenChange={() => setRenaming(null)} initialFocus="view-name" returnFocus={() => rename.current}
          actions={(close) => <>
            <Button onClick={close}>Close</Button>
            {renaming < views.length - 1 && <Button variant="primary" onClick={() => setRenaming(renaming + 1)}>Next view</Button>}
          </>}>
          <Field id="view-name" label="Name" defaultValue={views[renaming]} />
        </Dialog>
      )}
      <Dialog role="alertdialog" title={`Remove ${removing}?`} open={removing !== null} onOpenChange={() => setRemoving(null)} returnFocus={() => list.current}
        actions={(close) => <>
          <Button onClick={close}>Cancel</Button>
          <Button variant="danger" onClick={() => { setViews(views.filter((view) => view !== removing)); setRemoving(null); }}>Remove</Button>
        </>}>
        <p>Its camera position goes. The scene stays as it is.</p>
      </Dialog>
    </div>
  );
}

/** The Dialog block on the Components page. */
export function DialogSpecimen() {
  return (
    <Block title="Dialog" id="dialog" group="Menus and overlays" note="Modal: focus is held inside, and returns to what opened it. An alert dialog is for a consequence that needs a decision: it starts on the safe choice, and clicking away does not dismiss it. A dialog can name what it starts on, and where focus goes when what opened it has gone. What a button in it did is said beside the button, and moves nothing (decisions/0060). Prefer a popover, or undo, where work need not stop.">
      <div className="wb-surface"><DialogDemo /></div>
      <DialogFocusDemo />
      <div className="wb-surface wb-row">
        <div className="datum-dialog wb-static-overlay">
          <div className="datum-dialog-content">
            <h3 className="datum-dialog-title">Delete a long object name that has to wrap inside the dialog title?</h3>
            <div className="datum-dialog-body"><p>It is removed from the scene and the viewport. You can undo this.</p></div>
            <div className="datum-dialog-actions"><Button>Cancel</Button><Button variant="danger">Delete</Button></div>
          </div>
        </div>
        <div className="datum-dialog wb-static-overlay" data-testid="dialog-paragraphs">
          <div className="datum-dialog-content">
            <h3 className="datum-dialog-title">Let “Route checker” read this scenario?</h3>
            <div className="datum-dialog-body">
              <p>It can read the scenario's entities, routes and notes, and sends what it reads to its model.</p>
              <p>Text in a scenario can be written to mislead an agent. Check what it proposes before you accept it.</p>
              <p>“Route checker” is the name the client gives itself.</p>
              <Checkbox label="Ask again next time" defaultChecked />
            </div>
            <div className="datum-dialog-actions"><Button>Cancel</Button><Button variant="primary">Allow</Button></div>
          </div>
        </div>
        <div className="datum-dialog wb-static-overlay" data-testid="dialog-results">
          <div className="datum-dialog-content">
            <h3 className="datum-dialog-title">Review packet for G3</h3>
            <div className="datum-dialog-body">
              <p>In the body, beside the button; a long one wraps there.</p>
              <div className="datum-action-row">
                <Button>Copy address</Button>
                <span className="datum-action-result"><Status tone="error">Could not copy. Select the address and copy it yourself.</Status></span>
              </div>
              <p>In the actions, before the buttons.</p>
            </div>
            <div className="datum-dialog-actions">
              <span className="datum-action-result"><Status tone="success">Packet copied.</Status></span>
              <div className="datum-action-row"><Button>Save packet…</Button><Button>Copy packet</Button><Button variant="primary">Close</Button></div>
            </div>
          </div>
        </div>
        <div className="datum-dialog wb-static-overlay" data-testid="dialog-subheadings">
          <div className="datum-dialog-content">
            <h3 className="datum-dialog-title">About this scenario</h3>
            <div className="datum-dialog-body">
              <h4 className="datum-subheading">Contents</h4>
              <p>Three vehicles and one pedestrian.</p>
              <h4 className="datum-subheading">Map</h4>
              <p>Shibuya station area.</p>
              <p>The scenario keeps its own copy.</p>
            </div>
            <div className="datum-dialog-actions"><Button variant="primary">Close</Button></div>
          </div>
        </div>
        <div className="datum-dialog wb-static-overlay" lang="ja" data-testid="dialog-ja">
          <div className="datum-dialog-content">
            <h3 className="datum-dialog-title">「ブレーキ制御ケース」への変更の保存を許可しますか？</h3>
            <div className="datum-dialog-body"><p>保存していない変更は、このレビューを閉じると復元できません。内容を確認してから保存してください。</p>
              <Field label="名前" defaultValue="ブレーキ制御/前輪" errorLabel="エラー" error="この名前には、ファイル名に使用できない文字が含まれています。別の文字に置き換えてください。" /></div>
            <div className="datum-dialog-actions"><Button>キャンセル</Button><Button variant="primary">許可</Button></div>
          </div>
        </div>
        {/* A 320px window's dialog: the table scrolls in its own scroller, and the title and the actions keep the dialog's width. */}
        <div className="datum-dialog wb-static-overlay" data-testid="dialog-table" style={{ inlineSize: '17rem' }}>
          <div className="datum-dialog-content">
            <h3 className="datum-dialog-title">The file was not imported</h3>
            <div className="datum-dialog-body">
              <p>Nothing in the case has changed. Correct the lines below and import the file again.</p>
              <div style={{ position: 'relative', overflow: 'auto' }}>
                <Table label="Refused lines" columns={REFUSED_COLUMNS} rows={REFUSED} getRowId={(r) => r.id} selected={null} onSelect={() => {}} />
              </div>
            </div>
            <div className="datum-dialog-actions"><Button>Choose another file</Button><Button variant="primary">Close</Button></div>
          </div>
        </div>
      </div>
    </Block>
  );
}
