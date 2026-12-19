---
name: wanmo-short-video-storyboard
description: Turn a short brief into a shot-by-shot storyboard and submit each shot as an async task on the Wanmo video API. Use for vertical social clips and product teasers built from the user's own material. Shows the plan and the live price first, and submits only the shots the user approves.
license: AGPL-3.0 (version 3 only; full text in LICENSE at the repository root)
metadata:
  author: MoleAPI
  homepage: https://wanmo.ai/skills/wanmo-short-video-storyboard
---

# Wanmo short video storyboard

Instructions for an agent planning and generating short video shots through
the Wanmo API. There is no script in this skill.

## Before anything else

- Use only footage, images, copy and likenesses the user owns or is licensed
  to use. Do not imitate a real person or invent product claims.
- The API key is read from the `WANMO_API_KEY` environment variable. Never
  ask for it in the chat. If it is missing, point the user to
  `https://wanmo.ai/token` and stop.
- Video generation is the most expensive call on the platform. Nothing is
  submitted before the user approves a named shot at a stated price.

## Steps

1. **Brief.** Collect: goal of the clip, audience, platform, aspect ratio
   (9:16 unless told otherwise), total length, and reference assets.
2. **Storyboard.** Write a table, one row per shot: number, duration,
   framing, camera move, subject action, on-screen text (if any), and
   whether the shot starts from text or from a reference image. Keep it to
   six shots or fewer. Stop here and ask for edits.
3. **Pick a model.** List models with `GET https://api.wanmo.ai/v1/models`
   (bearer header) and read prices from `https://wanmo.ai/llms-full.txt`.
   Check on the model's page that it supports the duration, the aspect ratio
   and, for image-to-video, image input. If a shot does not fit the model,
   say which value has to change. Do not silently change it.
4. **Quote.** Give the price per shot and the total for the approved shots.
   Some video models are billed per call and some per second; print the unit
   the catalog prints and do not convert between them.
5. **Submit one shot.** `POST https://api.wanmo.ai/v1/video/generations`
   with `model`, `prompt` and the fields that model documents. The reply
   carries a task id.
6. **Poll.** `GET https://api.wanmo.ai/v1/video/generations/<task_id>` at a
   growing interval (2 s, 5 s, 10 s, then every 30 s). After ten minutes stop
   polling, hand the user the task id, and say the task may still finish.
7. **Review, then continue.** Show the result, compare it with the row in
   the storyboard, and ask before submitting the next shot.

## Shot prompt pattern

`<framing>` of `<subject>`, `<action>`, camera `<move>`, `<lighting>`,
`<duration>` seconds, no music, no captions unless listed.

## Failure handling

- A dropped connection after submit is not a failed task: poll the task id
  you already have. Never submit the same shot again to "make sure".
- `429`: honour `Retry-After`, retry once.
- A failed or rejected task: report the reason the API returned. A retry is
  a new priced step that needs a new yes.

## Not for

Lip-sync or voice-over with a model that does not list audio, long-form
video, or editing existing footage.
