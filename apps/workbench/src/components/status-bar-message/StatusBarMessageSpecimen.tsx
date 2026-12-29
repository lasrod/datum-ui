import { Status, StatusBar, StatusBarButton, StatusBarMessage } from '@assurance-forge/datum-react';
import { Block, Example } from '../../lib/specimen';

/** The Status-bar message block on the Components page. */
export function StatusBarMessageSpecimen() {
  return (
    <Block title="Status-bar message" id="status-bar-message" group="Layout and frame" note="What just happened, in the bar's flexible middle, with at most one action. The message is a polite live region that is in the page from the start; the action is outside it. The next message replaces the last and nothing times out. A long message is never cut: it takes a row of its own and wraps there, a 24px row per line, and its action stays whole.">
      <div className="wb-frame wb-examples">
        <Example caption="empty: the slot is the spacer">
          <StatusBar><Status tone="success">Saved</Status><StatusBarMessage /><span>SACM 2.3</span></StatusBar>
        </Example>
        <Example caption="message">
          <StatusBar><Status tone="success">Saved</Status><StatusBarMessage>Undone</StatusBarMessage><span>SACM 2.3</span></StatusBar>
        </Example>
        <Example caption="message and action">
          <StatusBar><Status tone="success">Saved</Status><StatusBarMessage action={{ label: 'Undo', tabIndex: -1 }}>Moved G3 under S1</StatusBarMessage><span>SACM 2.3</span></StatusBar>
        </Example>
        <Example caption="action focused">
          <StatusBar><Status tone="success">Saved</Status><StatusBarMessage action={{ label: 'Undo', tabIndex: -1, ...{ 'data-force': 'focus' } }}>Moved G3 under S1</StatusBarMessage><span>SACM 2.3</span></StatusBar>
        </Example>
        <Example caption="refused or failed: the shape and the words take the status colour">
          <StatusBar><Status tone="success">Saved</Status><StatusBarMessage tone="error">Layout failed: G4 links to itself</StatusBarMessage><span>SACM 2.3</span></StatusBar>
        </Example>
        <Example caption="done, with a loss: a warning that can be undone">
          <StatusBar><Status tone="success">Saved</Status><StatusBarMessage tone="warning" action={{ label: 'Undo', tabIndex: -1 }}>Moved G3: 2 links were dropped</StatusBarMessage><span>SACM 2.3</span></StatusBar>
        </Example>
        <Example caption="news while an edit can still be undone: the action names the edit">
          <StatusBar><Status tone="success">Saved</Status><StatusBarMessage action={{ label: 'Undo statement change', tabIndex: -1 }}>Agent filed a finding on G3</StatusBarMessage><span>SACM 2.3</span></StatusBar>
        </Example>
        <Example caption="a long message takes a row and wraps there; the action is whole">
          <StatusBar data-statusbar-long=""><Status tone="success">Saved</Status><StatusBarMessage action={{ label: 'Undo', tabIndex: -1 }}>Moved G3 “Hazard H2 is mitigated by the redundant brake circuit” under S1</StatusBarMessage><span>SACM 2.3</span></StatusBar>
        </Example>
      </div>
      <div className="wb-frame" lang="ja" data-statusbar-narrow="" style={{ inlineSize: 'min(100%, 32.5rem)', marginBlockStart: 'var(--datum-space-16)' }}>
        <p className="wb-matrix-head" lang="en" style={{ margin: 0, padding: 'var(--datum-space-8) var(--datum-space-12)' }}>520px wide, Japanese: whole items wrap, and every row is 24px</p>
        <StatusBar>
          <Status tone="success">保存済み</Status>
          <StatusBarButton tabIndex={-1} progress={{ value: 3, max: 5, valueLabel: '5 件中 3 件を確認済み', longestValueLabel: '5 件中 5 件を確認済み' }}>レビュー R2</StatusBarButton>
          <StatusBarButton tabIndex={-1} tone="warning">レビュー R3 が停止：エージェントが 4 分間応答なし</StatusBarButton>
          <StatusBarMessage action={{ label: '元に戻す', tabIndex: -1 }}>G3「ハザード H2 は冗長ブレーキ回路で緩和される」を S1 の下に移動しました</StatusBarMessage>
          <span>ブレーキ制御ケース</span>
          <span>SACM 2.3</span>
        </StatusBar>
      </div>
      <div className="wb-frame" lang="ja" data-statusbar-tone="" style={{ inlineSize: 'min(100%, 20rem)', marginBlockStart: 'var(--datum-space-16)' }}>
        <p className="wb-matrix-head" lang="en" style={{ margin: 0, padding: 'var(--datum-space-8) var(--datum-space-12)' }}>320px wide, Japanese: a long failure wraps clear of its shape</p>
        <StatusBar>
          <Status tone="success">保存済み</Status>
          <StatusBarMessage tone="error" action={{ label: '記述の変更を元に戻す', tabIndex: -1 }}>レイアウトに失敗しました：G4 が自分自身にリンクしているため、配置を決められません</StatusBarMessage>
        </StatusBar>
      </div>
    </Block>
  );
}
