import { render } from '@testing-library/react';
import { type ReactElement, type Ref } from 'react';
import {
  Button, Checkbox, ExternalLink, Field, FieldCommand, Menu, MenuItem, Radio, SearchField, StatusBar, StatusBarButton, TableList, TableListItem, Toolbar, Tooltip,
} from './index';

/* A control that keeps a ref of its own gives the caller's `ref` the same node, and undoes it as React does: a callback
 * that returned a cleanup has it called and is not called with null, another is called with null, an object is emptied. */
type AnyRef = Ref<never>;
const CONTROLS: Array<[string, (ref: AnyRef) => ReactElement]> = [
  ['Button', (ref) => <Button ref={ref}>Run</Button>],
  ['Checkbox', (ref) => <Checkbox ref={ref} label="Snap" />],
  ['ExternalLink', (ref) => <ExternalLink ref={ref} href="https://example.org/">Plan</ExternalLink>],
  ['FieldCommand', (ref) => <FieldCommand ref={ref} label="Copy" icon={<svg />} />],
  ['Field with suggestions', (ref) => <Field ref={ref} label="Name" suggestions={['a']} />],
  ['Field with suggestions at the caret', (ref) => <Field ref={ref} multiline label="Text" suggestions={{ trigger: '[', items: [] }} />],
  ['Menu\'s trigger', (ref) => <Menu label="Repair" trigger={<Button ref={ref}>Repair</Button>}><MenuItem id="a">A</MenuItem></Menu>],
  ['Radio', (ref) => <Radio ref={ref} name="r" value="a" label="A" />],
  ['SearchField', (ref) => <SearchField ref={ref} label="Find" value="" onChange={() => {}} />],
  ['StatusBar', (ref) => <StatusBar ref={ref}>Ready</StatusBar>],
  ['StatusBarButton', (ref) => <StatusBarButton ref={ref}>Layers</StatusBarButton>],
  ['TableList', (ref) => <TableList ref={ref}><TableListItem reference="Sn1" onOpen={() => {}}>Report</TableListItem></TableList>],
  ['Toolbar', (ref) => <Toolbar ref={ref} label="Edit"><Button>Undo</Button></Toolbar>],
  ['Tooltip\'s control', (ref) => <Tooltip text="Undo"><button ref={ref} type="button">Undo</button></Tooltip>],
];

describe.each(CONTROLS)('the ref of %s', (_name, control) => {
  it('runs the cleanup its callback returned, and does not call it with null', () => {
    const cleanup = vi.fn();
    const ref = vi.fn((node: unknown) => { if (!node) throw new Error('called with null'); return cleanup; });
    const { unmount } = render(control(ref as unknown as AnyRef));
    expect(ref.mock.calls.at(-1)![0]).toBeInstanceOf(HTMLElement);
    expect(cleanup).toHaveBeenCalledTimes(ref.mock.calls.length - 1);
    unmount();
    expect(cleanup).toHaveBeenCalledTimes(ref.mock.calls.length);
  });

  it('calls a callback that returned nothing with null, and empties an object', () => {
    const ref = vi.fn((_node: unknown) => {});
    const object = { current: null as unknown };
    const first = render(control(ref as unknown as AnyRef));
    first.unmount();
    expect(ref.mock.calls.at(-1)![0]).toBeNull();
    const second = render(control(object as unknown as AnyRef));
    expect(object.current).toBeInstanceOf(HTMLElement);
    second.unmount();
    expect(object.current).toBeNull();
  });
});
