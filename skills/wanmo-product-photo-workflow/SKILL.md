---
name: wanmo-product-photo-workflow
description: Plan and run product photo jobs (white background, lifestyle scene, hand-held) on the Wanmo image API. Use when the user wants e-commerce images of a product they own or are licensed to use. Quotes the live price and waits for the user's go-ahead before every paid call.
license: AGPL-3.0 (version 3 only; full text in LICENSE at the repository root)
metadata:
  author: MoleAPI
  homepage: https://wanmo.ai/skills/wanmo-product-photo-workflow
---

# Wanmo product photo workflow

Instructions for an agent producing e-commerce product images through the
Wanmo API. There is no script in this skill.

## Before anything else

- Ask whose product it is. Work only with material the user owns or is
  licensed to use. Refuse to imitate another brand's packaging or a real
  person's likeness.
- The API key is read from the `WANMO_API_KEY` environment variable. Never
  ask the user to paste a key into the chat and never write one to a file.
  If the variable is missing, tell the user to create a key at
  `https://wanmo.ai/token` and export it in their own shell, then stop.
- Every image request spends account balance. State the model and its price
  before each call and wait for an explicit yes.

## Steps

1. **Brief.** Collect: product name, what must stay unchanged (shape, label
   text, logo, colour), target channel, aspect ratio, and how many images.
   Write the brief back in five lines or fewer and get it confirmed.
2. **Pick a model.** List image models with
   `GET https://api.wanmo.ai/v1/models` (bearer header). Read current prices
   from `https://wanmo.ai/llms-full.txt`, which is generated from the live
   catalog. Do not quote a price from memory. If a reference image is needed,
   choose a model whose page lists image input.
3. **Shot plan.** Propose one line per image, for example: white background
   1:1, lifestyle scene 4:5, hand-held 4:5. Give the per-image price and the
   total. This is the budget the user approves.
4. **One image at a time.** For each approved line send
   `POST https://api.wanmo.ai/v1/images/generations` with `model`, `prompt`
   and the size or aspect field that model documents. Send one request, show
   the result, then ask before the next. Never raise the count or switch to
   a more expensive model on your own.
5. **Check.** Compare the result with the "must stay unchanged" list. Image
   models can alter label text and proportions; say so plainly when it
   happened. Offer a retry only as a new priced step.
6. **Hand over.** Return the image URLs, the model used and the number of
   paid calls. Save files to the project only if the user has allowed
   filesystem writes in this client.

## Prompt pattern

`<product, exact name>` on `<surface or scene>`, `<lighting>`,
`<camera angle>`, keep `<unchanged items>` exactly as in the reference,
no added text, no extra objects.

## Failure handling

- `401`: the key is missing or revoked. Stop and say so.
- `429`: wait for the `Retry-After` value, then retry once.
- A `4xx` about parameters: fix the field the error names. Do not swap models.
- A `5xx` or a rejected prompt: report it. Do not retry in a loop.

## Not for

Medical, legal or safety claims on packaging, images of real people, or
copying a competitor's listing.
