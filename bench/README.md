# Derja tool-calling benchmark

**When a Tunisian asks in Derja, does the AI still pick the right tool?**

> **Draft.** An AI wrote the Derja. The project owner has approved the money, weather and train questions; the "no tool fits" group is still to be checked. No model has been scored.

There are 32 questions about rates, weather and trains. Each is asked in five forms that mean the same thing:

| Form | Example |
|---|---|
| Derja, Arabizi | nhez m3aya s7aba ghodwa fi beja? |
| Derja, Arabic letters | نهز معايا سحابة غدوة في باجة؟ |
| Standard Arabic | هل آخذ معي مظلة غدًا في باجة؟ |
| French | Je prends un parapluie demain à Béja ? |
| English | Should I take an umbrella tomorrow in Béja? |

Only the language changes, so a drop in the score comes from the language. That drop is the **Derja gap**. This example is a trap: سحابة is an umbrella in Derja and a cloud in standard Arabic.

## Correct the Derja

This needs a Tunisian speaker, not a programmer. Open [`cases.yaml`](cases.yaml), read the `arabizi` and `derja` lines, and fix anything you would not say. Keep the meaning equal to the English line. When the whole file is done, change `reviewed: false` to `reviewed: true`.

## How it scores

The model gets the real tools and instructions of this server, one question, and a frozen date: Monday 28 December 2026, 09:00. Only its first move counts. The tool is not run.

- **Pass:** the right tool with the right arguments.
- **Places** are right when the server finds the right town, so `Sfax`, `صفاقس` and `sfa9es` all count.
- **Nine questions fit no tool**, such as the price of a louage or a TGM time. There, a pass means no call.
- Code does the grading, not another AI. The rules are in [`grade.ts`](grade.ts).
- Refusals count as misses and have their own column. Failed requests and answers cut off at the length limit are not scored.

## Run it

See what a run would send, and a rough cost. This is free and needs no account:

```bash
npm run bench
```

Sign in, then send it. **This costs money.** By default it asks Claude Opus 5.6, Sonnet 5.6 and Haiku 5.5; choose others with `--models a,b`, and repeat each question with `--reps 3`.

```bash
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```

```bash
npm run bench -- send
```

It prints the next command, which waits for the answers and writes `REPORT.md`. Answers usually arrive within an hour, and can take a day.

To score a model from another company, write its answers in the `Row` shape from [`report.ts`](report.ts).

## What it cannot tell you

- With 32 questions, only large gaps are clear. The report prints a 95% interval for each gap.
- The server's descriptions already explain some Derja words. The score is for a model **with this server**, not for its Derja alone.
- It does not judge the wording of the answer, or longer conversations.
