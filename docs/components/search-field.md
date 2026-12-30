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
| ↓ | `onMoveToResults`, once while held |
| Escape | `onEscape`, once while held, and goes no further, to a dialog say. The text stays |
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
<p class="datum-meta" role="status"></p>
<div id="results" tabindex="-1">…the list…</div>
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
  onSearch={search} onSubmit={openFirst} aria-controls={found ? 'results' : undefined}
  onMoveToResults={() => list.current?.focus(changed ? first : undefined)} />
<p className="datum-meta" role="status">{count}</p>
{found ? (
  <div id="results" className="results" tabIndex={-1}>
    <ListBox ref={list} label="Results" activation="manual" value={opened} onChange={open} groups={groups}
      onLeaveStart={() => field.current?.focus()} />
  </div>
) : null}
```

What the product does:

- **`aria-controls`** names what holds the results, and only while that is in the page. Keep the field and the number of
  results outside what scrolls: [list.md](list.md#a-list-under-something-that-stays) says why.
- **`onSubmit` may come before the search it belongs to,** while you wait for a rest in the typing. Run that search at once
  with the text `onSubmit` is given, and open its first result, not the first of the last search.
- **↓ after a changed text goes to the first result:** `focus(first)`. With no value, `focus()` goes to the opened row
  where that is still in the list, which is right only while the text is the one it was opened from.
- **When the results go while the focus is in them,** give the focus back to the field: a list that is not in the page
  cannot.
- **`dir`** goes on what holds the field, not on the field: on the `<input>` alone, the text would turn and the magnifier
  and the × would not.

## Records

- `decisions/0093`: a search field over its results (#422).
