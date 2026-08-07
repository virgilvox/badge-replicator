# Rules for working in this repository

These rules are absolute. They apply to every file, every commit, and every
generated string, including code comments, UI copy, log output, and test
fixtures.

## Attribution

- Never add Claude, any AI assistant, or any AI or LLM tool as an author,
  co-author, contributor, or credit of any kind. Not in commit messages,
  not in Co-Authored-By trailers, not in package.json, not in comments,
  not in documentation, not in changelogs, not in the UI.
- Commit messages carry no trailers, no badges, no generated-with lines.
  Subject in the imperative, lowercase, under 60 characters. Body only when
  the change needs explaining, wrapped at 72.

## Language

- Never use emojis. Anywhere. Including commits, comments, and log output.
- Never use em dashes or en dashes. Use commas, periods, or the word "to"
  for ranges. This includes code, UI strings, and documentation.
- No exclamation marks in prose or UI copy.
- No marketing adjectives: seamless, powerful, robust, comprehensive,
  beautiful, blazing, delightful, and their kin. Say what the thing does.
- No filler openers: "Let's", "Simply", "Just", "Note that", "In this
  section we will". Start with the fact.
- No summary paragraphs that restate what was just said.
- UI copy is lowercase, terse, second person for instructions. Name the
  failure mode instead of hiding it.

## Design

- The theme is `@virgilvox/hackbuild-ui`. Its GUIDELINES.md is the design
  law. Read it before touching styles.
- Compose from `Hb*` components first. Only write app CSS for layout this
  library does not cover, and key it off `--hb-*` tokens.
- No raw hex and no raw px spacing in app CSS. New values go into
  `src/styles/app.css` as tokens keyed off the hb set. The one exception is
  the holographic film preview, whose spectrum is simulated physics rather
  than brand color, and which is confined to `src/styles/holo.css`.
- Zero border radius. Hard offset shadows only, no blur, no gradients on
  chrome.
- Icons are `HbIcon`. Never emoji.
- No horizontal scroll at 390 px. Check every view at 390 px before it
  ships.

## Code conventions

- Vue 3 SFCs, `<script setup>`, TypeScript. One component per file,
  PascalCase.
- Rendering math, image processing, and geometry live in `src/lib` as pure
  functions with no Vue and no DOM globals beyond what they are handed.
  Anything that runs in both the main thread and a worker belongs there.
- State lives in Pinia setup stores in `src/stores`. Components read
  stores, they do not own cross-view state.
- Persisted state uses `useLocalStorage` from `@vueuse/core` inside the
  store that owns it, under a `br.` key prefix. Never persist image data.
- Network calls live in `src/services`. Components never call `fetch`.
- Props are typed interfaces with `withDefaults`. Emits are typed. Two way
  state uses `defineModel`.
- Every interactive element handles keyboard use and carries the right ARIA
  role and state.

## Secrets

- API keys are entered by the user and stored in `localStorage` on their
  own machine. Say so in the UI next to the field, along with the fact that
  any script running on this origin can read them. Never send a key
  anywhere except the vendor endpoint it belongs to. Never log a key, never
  include one in an error message, never commit one.

## Verification

- `npm run typecheck` and `npm run build` must pass before a commit.
- Run `npm run dev` and look at the result in a real browser at desktop
  width and at 390 px. Counting classes headlessly is not looking.
