# Subject, commit and reference

Three parts of an editing panel: the subject names what the panel is about, one object or a selection set; the
commit bar says what is pending and holds Revert and Apply; a reference opens the object that owns some data. A
link to another page is an external link; an action on the selection is a button.

## Anatomy

- `.datum-panel-subject`: in a [panel](panel-and-section.md)'s title, the object's name at heading size, with
  `tabindex="-1"` so focus can move to it; `.datum-panel-meta` after it and a space, its kind, in secondary metadata type. The space
  keeps the two apart when the title is read or copied; the title's flex row does not draw it.
- `.datum-commit`: in the panel's footer, `.datum-commit-note` (what is pending, or what blocks it), then Revert and
  Apply, as [buttons](button.md); the note wraps above them when it must.
- `.datum-reference`: a ghost `.datum-button` in the text's colour, underlined, as tall as a list row; `.datum-mono`
  for an identifier. With `data-inline`, in a heading or a sentence: the size, weight, colour and line height of
  the text around it (`decisions/0059`).

## States

- **Subject:** a focus ring when focus moves to it.
- **Commit actions:** a button's states; unavailable while there is nothing to apply or revert, and still focusable.
- **Reference:** a ghost button's rest, hover, pressed, focus and disabled ([States](../component-contract.md#states));
  inline, hover and pressed thicken the underline, and pressed takes `surface.pressed`.

The rules are the contract's [Selection and subject](../component-contract.md#selection-and-subject) and
[Pending changes](../component-contract.md#pending-changes). The Subject, commit and reference block on the
Components page has a panel for one object and one for a selection set, references in a heading and in running
text, and a matrix of the reference and the inline reference in default, hover, pressed, focus and disabled.

## Keyboard

| Key | Does |
| --- | --- |
| Tab | Reaches a reference, and the commit bar's Revert and Apply, unavailable ones too |
| Enter, Space on a reference | Opens the object it names; the product moves the focus to the new subject |

The subject takes no Tab stop: an action that replaces the control that was pressed moves the focus to it
([Keyboard](../component-contract.md#keyboard), last paragraph).

## Assistive technology

- **Subject:** text in the panel's heading, so the heading names the region by it.
- **Commit bar:** the note is the description of Revert and Apply; a polite `role="status"` copy of it is said after
  a pause in typing, not key by key. Unavailable actions are `aria-disabled`.
- **Reference:** a `button` named by its visible text; inline, it is part of its heading's name.
- **Checked so far:** in jsdom, a subject that names a set and can take focus; unavailable commit actions focusable
  and described by the note; a reference's name and classes; an inline reference in a heading's name
  (`SubjectCommitAndReference.test.tsx`). In Chromium, the browser checks measure an inline reference at the text's
  size, weight and colour, no line taller and copied with its sentence, at compact and touch density
  (`subject-commit-and-reference.checks.mjs`), and move the focus to the new subject after a reference in the Studio
  (`interact.mjs`); axe runs on the Components page. No real screen reader has heard it
  ([screen-reader-passes.md](../screen-reader-passes.md)).

## Plain HTML

```html
<h2 class="datum-panel-title"><span class="datum-panel-subject" tabindex="-1">Ego vehicle</span> <span class="datum-panel-meta">Vehicle</span></h2>
<button type="button" class="datum-button datum-reference datum-mono" data-variant="ghost">road_0412</button>
<h3>Details of <button type="button" class="datum-button datum-reference" data-variant="ghost" data-inline>G7</button></h3>
```

The commit bar is a `.datum-commit` with a `p.datum-meta.datum-commit-note` and two buttons described by it; the page
speaks the note after a pause. The recipes are the comments of
`packages/css/src/components/subject-commit-and-reference/subject-commit-and-reference.css`;
`packages/css/examples/vanilla.html` has a subject and an inline reference.

## React

`Subject`, `CommitBar` and `ReferenceLink`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `Subject` `name`, `kind`, `ref` | The object or the set ("3 vehicles", with no kind); its kind; a ref to move focus to it |
| `CommitBar` `note` | What is pending, or what blocks it, in words |
| `CommitBar` `applyLabel`, `revertLabel`, `canApply`, `canRevert` | The actions' labels, and whether each can act now |
| `CommitBar` `onApply`, `onRevert` | What they do |
| `ReferenceLink` `mono`, `inline` | An identifier's face; in a heading or a sentence |

```tsx
<Panel title={<Subject name="Ego vehicle" kind="Vehicle" />}
  footer={<CommitBar note="1 change to apply" applyLabel="Apply" revertLabel="Revert" canApply canRevert onApply={apply} onRevert={revert} />}>
  <PropertyGrid>
    <PropertyRow label="Road" value={<ReferenceLink mono onClick={openRoad}>road_0412</ReferenceLink>} />
  </PropertyGrid>
</Panel>
```

## Records

- `decisions/0059`: a reference in a heading or a sentence is inline.
- #147 the inline reference.
