# Exercise Structure

Each book chapter lives in its own `chapter-N/` folder and contains two files:

```text
chapter-N/
├── exercise.mjs   # Starting code for the exercise (unsolved)
└── test.mjs       # Tests that define the expected behavior
```

## Creating a new exercise (agent workflow)

When the user says something like **"create the exercise for chapter N"**, the agent must:

1. Create `chapter-N/exercise.mjs` and `chapter-N/test.mjs` for that chapter of _Clean Code_.
   All generated content — code, identifiers, comments, headers and test names — must be written
   in English.
2. Choose a fresh domain and problem shape that does not repeat existing chapter exercises
   (for example, do not repeat transaction results with `{ ok, err }`, injected ID generators,
   coupons, membership tiers, or the same data-mutation pattern in every chapter).
3. Create an **unsolved exercise for the student**, not the solution:
   - Leave every checklist item in `exercise.mjs` as `[x]`.
   - Keep the baseline implementation working for its documented business rules, but with the
     design problem of the chapter intentionally present (bad names, long functions, hidden state,
     mutation, etc.).
   - Do **not** export the final target API names from `exercise.mjs` unless the chapter asks to
     keep them; the tests are allowed to fail initially because the expected exports are missing.
4. Define the exercise target in `test.mjs`:
   - Import the clean API names the student must export after refactoring.
   - Prove the expected behavior with deterministic cases, at least one error/boundary case, and
     non-mutation of inputs when applicable.
   - Inject dependencies (such as an ID generator or clock) only when the chosen problem naturally
     needs them.
5. Do not modify existing chapters.
6. Verify that running the tests fails before the exercise is solved (for example, because the
   expected exports do not exist yet). The tests must pass after solving without editing the
   contract.
7. Only solve/refactor the exercise when the user explicitly asks to solve it. When solving,
   update the checklist with `[x]` or `OK`.

## `exercise.mjs`

It must start with a header containing:

1. **Title**: book chapter and main topic.
2. **Idea**: Clean Code principle being practiced.
3. **What to do**: numbered list of concrete goals, using `[x]` while pending and `[x]` or `OK` when completed.
4. **API contract**: if the tests expect specific export names, state them explicitly.

After the header:

- An **unsolved** implementation that preserves the base behavior but contains the problem to fix (bad names, hidden global state, overly long functions, etc.).
- Constants, helpers, and exported classes as needed.
- No external dependencies; use standard JavaScript (`.mjs`).
- Avoid mutating inputs whenever the chapter allows it.

## `test.mjs`

It must start with a brief header explaining:

1. What the tests prove.
2. Which cases the student must cover.

Use `node:test` and `node:assert/strict`, and include at least:

- A happy-path case with a deterministic result (by injecting dependencies such as ID generators).
- An error or boundary case.
- A test that inputs are not mutated when applicable.

The tests are the **exercise target**: they may fail at the start (for example, because the API does not yet have the expected names) and should pass once the exercise is solved, without changing the contract.

## Running the tests

```bash
node --test chapter-N/test.mjs
```
