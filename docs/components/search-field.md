# Search field

A text to search for, over a list of results that stays. For a value with suggestions that complete it, use a `Field`
with `suggestions`; for the results, a `ListBox` with `activation="manual"`.

## Anatomy

- `.datum-field.datum-search-field`: the whole.
- `<label class="datum-visually-hidden">`: the name.
- `.datum-search-field-row`: the input group, with a toggletip after it.
- `.datum-input-group`: the magnifier (its `::before`), the `.datum-input` and the ×.
- `.datum-search-field-clear`: the ×, `hidden` while there is no text. Its target is the field's height square, over the
  border, and at least 24px where the controls are.
- An error under the row, as a field's.

## States

A field's: [States](../component-contract.md#states) and [Fields](../component-contract.md#fields). Its own rules are
[Search field](../component-contract.md#search-field). Its own:

- **Empty:** the placeholder, and no ×.
- **× hover and pressed:** a chip round the glyph, inside the field.
- **Forced colours:** the magnifier and the × in the text colour; the × has an outline under the pointer.

The Search field block on the Components page shows the matrix; Find and its results, on Compositions, has it in use.

## Keyboard

One Tab stop. The × is not one.

| Key | What it does |
| --- | --- |
| Enter | `onSubmit`, once while held |
| ↓ | `onMoveToResults` |
| Escape | `onEscape`, and goes no further, to a dialog say. The text stays |
| Any of them while an input method composes | The input method's |

A key is left alone where its prop is not given, and with a modifier.

## Assistive technology

A search box named by `label`, with `aria-controls` for the results. An error describes it and is announced, as a
field's is. The number of results is the product's to say, in a `role="status"`. The × is a button named by
`clearLabel`. No screen reader has read it yet ([screen-reader-passes.md](../screen-reader-passes.md)).

## Plain HTML

```html
<div class="datum-field datum-search-field">
  <label class="datum-visually-hidden" for="find">Find</label>
  <div class="datum-search-field-row">
    <div class="datum-input-group">
      <input id="find" class="datum-input" type="text" role="searchbox" autocomplete="off" enterkeyhint="search" aria-controls="results">
      <button type="button" class="datum-search-field-clear" tabindex="-1" aria-label="Clear" hidden></button>
    </div>
  </div>
</div>
```

The keys, the composition and the × are the page's: `packages/css/examples/find.html` has them, over its results.

## React

`SearchField`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `label` | The name, not shown |
| `value`, `onChange` | The text, also while it is composed |
| `onSearch` | The text to search for: each change, and once as a composition ends. Wait for a rest in the typing yourself |
| `onSubmit`, `onMoveToResults`, `onEscape` | Enter, ↓ and Escape |
| `clearLabel`, `errorLabel` | Copy: "Clear", "Error" |
| `error` | What is wrong with the text |
| `toggletip` | A `Toggletip` after the field |

`ref`, `placeholder`, `aria-controls`, `disabled` and other attributes go to the `<input>`.

```tsx
<SearchField ref={field} label="Find" placeholder="Identifier or words" value={text} onChange={setText}
  onSearch={search} onSubmit={openFirst} onMoveToResults={() => list.current?.focus()} aria-controls="results" />
<ListBox ref={list} label="Results" activation="manual" value={opened} onChange={open} groups={groups}
  onLeaveStart={() => field.current?.focus()} />
```

Put `aria-controls` on it only while the results are in the page. Keep the field and the number of results outside what
scrolls: [list.md](list.md#a-list-under-something-that-stays) says why.

## Records

- `decisions/0093`: a search field over its results (#422).
