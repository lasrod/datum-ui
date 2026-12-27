import { Block } from '../../lib/specimen';
import { BesideChosen, StaticItem } from '../menu/MenuSpecimen';

/**
 * A whole context menu shown in place, as it opens on a node: what can be added there. What cannot be
 * is unavailable, with no line under it: the reason of the one chosen shows beside the menu.
 */
function StaticContextMenu({ label, refused, chosen }: { label: string; refused: Partial<Record<string, string>>; chosen?: string }) {
  const adds = ['Goal', 'Strategy', 'Solution', 'Context', 'Assumption', 'Justification'];
  return (
    <BesideChosen reason={chosen ? refused[chosen] : undefined}>
      <div className="datum-popover wb-static-overlay wb-context-specimen" data-kind="menu">
        <div className="datum-menu" role="menu" aria-label={label}>
          <div role="group" aria-label="Add">
            <div className="datum-menu-heading" role="presentation">Add</div>
            {adds.map((kind) => (
              <StaticItem key={kind} disabled={!!refused[kind]} reason={refused[kind]} chosen={chosen === kind}>Add {kind}</StaticItem>
            ))}
          </div>
          <hr className="datum-menu-separator" />
          <StaticItem shortcut="Shift+1">Fit all</StaticItem>
        </div>
      </div>
    </BesideChosen>
  );
}

/** The Context menu block on the Components page. */
export function ContextMenuSpecimen() {
  return (
    <Block title="Context menu" id="context-menu" group="Menus and overlays" note="A menu opened at a point rather than from a button: a right click opens it at the pointer, and the menu key or Shift+F10 at a point the product gives, such as the selected node on a canvas. Its items, keys and look are a menu's, and a click or scroll outside, a wheel or a window blur closes it. An item that cannot be chosen here stays in reach and says why: the reason is its description, read when focus arrives, and shows beside the menu when the item is chosen or rested on, so a menu of six refusals is no taller or wider than one of none. Near an edge it opens back from the point. Try it on the live diagram above, and in the Diagram workspace composition.">
      <div className="wb-surface wb-row wb-context-specimens">
        <StaticContextMenu label="Strategy S1" chosen="Solution" refused={{ Solution: 'A Strategy is supported by goals: add a Goal first.' }} />
        <StaticContextMenu label="Solution Sn1" chosen="Goal" refused={Object.fromEntries(['Goal', 'Strategy', 'Solution', 'Context', 'Assumption', 'Justification'].map((kind) => [kind, 'A Solution is a leaf: nothing goes under it.']))} />
      </div>
    </Block>
  );
}
