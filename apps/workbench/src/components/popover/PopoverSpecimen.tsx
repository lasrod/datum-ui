import { Button, Popover, Status } from '@assurance-forge/datum-react';
import { Block } from '../../lib/specimen';

/** The Popover block on the Components page. */
export function PopoverSpecimen() {
  return (
    <Block title="Popover" id="popover" group="Menus and overlays" note="Anchored and non-modal, and it can hold controls. Focus moves in and returns to the trigger; Escape or a click outside closes it. Its description, a sentence or two drawn first, is read as focus moves in.">
      <div className="wb-surface wb-row">
        <Popover label="Findings on this scene" trigger={<Button>Open popover</Button>}>
          {(close) => (
            <>
              <h3 className="datum-dialog-title">Findings on this scene</h3>
              <Status tone="warning">1 warning</Status>
              <div><Button onClick={close}>Close</Button></div>
            </>
          )}
        </Popover>
        <Popover label="Read-only" trigger={<Button>Read-only</Button>}
          description="Another window has this case open, so changes here are not kept. Close it there to edit here.">
          {(close) => <div><Button onClick={close}>Close</Button></div>}
        </Popover>
        <div className="datum-popover wb-static-overlay" lang="ja" data-testid="popover-ja" style={{ inlineSize: '14rem' }}>
          <div className="datum-popover-content">
            <p>このケースは別のウィンドウで開いているため、ここでの変更は保存されません。</p>
            <div><Button>閉じる</Button></div>
          </div>
        </div>
      </div>
    </Block>
  );
}
