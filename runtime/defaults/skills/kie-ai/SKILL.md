---
name: kie-ai
description: Use when generating images, video, or music through the kie.ai unified AI API — calling Veo, Flux, Nano Banana, GPT Image, Suno, Runway, etc., handling auth, and polling async tasks.
---

# kie.ai API

## Overview

kie.ai is one API in front of many AI models — video (Veo, Kling, Seedance,
Runway), image (Flux-2, Nano Banana, GPT Image, Seedream, Imagen, Qwen), music
(Suno) and LLMs. Switch models without rebuilding your backend. Typically
30–50% cheaper than official APIs (up to 80% for some models).

**Core principle:** all generation is **asynchronous** — you create a task, then
either poll for the result or receive a webhook callback.

## When to use

- You need image/video/music generation but don't want to integrate each
  provider's SDK separately.
- Cost-sensitive generation where official APIs are too expensive.
- You want to A/B different models behind one integration.

## Authentication

- Base URL: `https://api.kie.ai`
- Get a key at [kie.ai](https://kie.ai). Store it in an env var; **never commit it**.

Every request needs both headers (missing/incorrect → `{"code":401,...}`):

```
Authorization: Bearer <YOUR_API_KEY>
Content-Type: application/json
```

## The async task flow

```
POST  create task          → 200 OK + a task id   (created, NOT done)
                ├─ provide a callback (webhook) URL in the request, OR
                └─ poll the "query record info" endpoint with the task id
GET   query record info    → status + result URLs when complete
```

A `200 OK` only means the task was **created**. You must poll or use a callback to
get the actual output.

## Example — Flux Kontext (text-to-image / edit)

```bash
curl -X POST https://api.kie.ai/api/v1/flux/kontext/generate \
  -H "Authorization: Bearer $KIE_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "a red fox in a snowy forest, cinematic",
    "aspectRatio": "16:9",
    "model": "flux-kontext-pro"
  }'
# → returns a task id; then poll the get-details endpoint (or set a callBackUrl)
```

```javascript
// Node: create then poll
const base = "https://api.kie.ai/api/v1/flux/kontext";
const headers = {
  Authorization: `Bearer ${process.env.KIE_API_KEY}`,
  "Content-Type": "application/json",
};

const create = await fetch(`${base}/generate`, {
  method: "POST",
  headers,
  body: JSON.stringify({ prompt: "a red fox in a snowy forest", aspectRatio: "16:9" }),
}).then((r) => r.json());

const taskId = create.data?.taskId ?? create.taskId;
// poll get-details until status is complete, then read the image URL
```

## Quick reference

| Category | Models (examples) |
| --- | --- |
| Video | Veo 3.1 / Veo 3.1 Fast, Kling, Seedance, Runway, Grok Imagine, Wan |
| Image | Flux-2, Nano Banana / Nano Banana Pro, GPT Image (1.5/2), Seedream, Imagen 4, Qwen, Recraft, Ideogram |
| Music | Suno |
| Utility | Topaz (upscale), Infinitalk (audio→video) |

- Browse all current models + per-model request schemas: **[kie.ai/market](https://kie.ai/market)**
- Each model page links a Playground to test before coding.
- Live pricing: **[kie.ai/pricing](https://kie.ai/pricing)**. Endpoint paths and
  request fields vary per model — confirm on that model's doc page.

## Common mistakes

- **Treating `200 OK` as "done".** It means "task created." Poll or use a callback.
- **Missing `Content-Type: application/json` or `Authorization`** → `401`.
- **Hardcoding the API key.** Read from `process.env.KIE_API_KEY`; keep it in a
  git-ignored `.env`.
- **Assuming one request schema fits all models.** Fields differ per model — check
  the model's page on kie.ai/market.
- **No timeout/backoff when polling.** Video tasks can take a while; poll with a
  sane interval and a max-wait.
