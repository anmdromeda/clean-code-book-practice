# Exercise Structure

Each book chapter lives in its own `chapter-N/` folder and contains two files:

```text
chapter-N/
├── exercise.mjs   # Starting code for the exercise (unsolved)
└── test.mjs       # Tests that define the expected behavior
```

## `exercise.mjs`

It must start with a header containing:

1. **Title**: book chapter and main topic.
2. **Idea**: Clean Code principle being practiced.
3. **What to do**: numbered list of concrete goals, using `[ ]` while pending and `[x]` or `OK` when completed.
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
