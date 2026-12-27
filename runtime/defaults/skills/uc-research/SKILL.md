---
name: uc-research
description: Research on the UnknownCheats forum (game hacking, anti-cheat, kernel, reverse engineering) via the `unknowncheats` MCP server, with the user's own signed-in account — search, read threads and replies, open pages, download attachments into quarantine. Load when a topic is likely discussed there and a community source is useful.
---
# UnknownCheats research

The tools come from the `unknowncheats` MCP server (`uc_*`). Setup: `lab-uc login`
(the user signs in themselves), then restart the agent in the lab folder.

## Method

1. `uc_status` once: confirms the session is signed in.
2. `uc_search_cache` first — instant, no request to the site.
3. Then `uc_search` (forum search; forum 185 = Anti-Cheat Research) or
   `uc_list_threads` to browse a section, and `uc_get_thread` to read
   (`all_pages=true` or `page=N` for the replies).
4. `uc_open` reads any other unknowncheats.me page (profiles, downloads section, file pages).
5. Files: look at a post's attachments, then `uc_download(url)`. If it returns an
   HTML page, pick from `candidate_links`; if the download is JavaScript-triggered,
   use `uc_click_download(page_url, "Download")`.
6. `uc_sync` fills the cache in bulk. Slow by design: start with `pages=1`.

## Rules

- Every network call takes several seconds (a deliberate rate limit protecting the
  user's account). No massive loops; prefer the cache.
- Cloudflare or session error: stop and ask the user to run
  `lab-uc login`. Never attempt to bypass an anti-bot check.
- Downloads are untrusted: never executed or unpacked-then-run on
  the host. Give the path and SHA-256, copy into `Workspace/samples/` before analysis;
  static analysis is allowed, execution goes into the KLab VM (rule 2 of `AGENTS.md`).
- A forum post is a claim, not a fact: cite the source (thread title, author,
  post URL) and cross-check the important points against the code, the docs or your
  own analysis.