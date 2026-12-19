---
name: wanmo-multi-model-pricing-audit
description: Compare the public Wanmo prices of several candidate models for a workload the user describes, and report the arithmetic. Read-only, makes no generation call and spends nothing. Use when choosing between models on cost, or checking an existing integration's model choice.
license: AGPL-3.0 (version 3 only; full text in LICENSE at the repository root)
metadata:
  author: MoleAPI
  homepage: https://wanmo.ai/skills/wanmo-multi-model-pricing-audit
---

# Wanmo multi-model pricing audit

Instructions for an agent comparing model prices on Wanmo. This skill reads
public pages only. It needs no API key and never calls a generation
endpoint.

## Sources, in this order

1. `https://wanmo.ai/llms-full.txt`: the full model list with prices,
   generated from the live catalog on each request.
2. The model's own page under `https://wanmo.ai/models/` for limits and
   supported inputs.

Record the time you read each source. Do not use a price from memory, from
another site, or from an earlier conversation.

## Steps

1. **Workload.** Ask for, or read from the project: requests per day, average
   input and output tokens per request (or images, or seconds of video), and
   which capabilities are required (vision, tools, long context, image input).
2. **Candidates.** Take the models the user names. If they name none, list
   up to five that meet the required capabilities and say how you chose them.
3. **Read prices.** For each candidate copy the unit exactly as printed:
   per million input tokens and per million output tokens, per image, per
   second, or per call. Keep the unit with the number.
4. **Compute.** Show the formula and the result per day and per 30 days.
   Token models: `requests x (input_tokens x input_price + output_tokens x
output_price) / 1,000,000`. Fixed-price models: `units x unit_price`.
5. **Report.** One table: model, unit prices, daily cost, 30-day cost,
   required capabilities met or not. Under it, list every assumption.

## Rules

- Never compare numbers that have different units. A per-call video price
  and a per-second video price are not converted into each other; show both
  as printed and say they cannot be ranked without the clip length.
- A model missing from the source is reported as "not listed now", not as
  free and not as zero.
- If the source could not be read, stop and say so. Do not estimate.
- State that the result is an estimate from public list prices at the read
  time, not an invoice.

## Not for

Quality or latency ranking, reading the user's bill or balance, or prices of
other platforms.
