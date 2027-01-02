---
name: elevenlabs
description: ElevenLabs CLI, MCP e API oficial (TTS, STT, Sound Effects, Music, Dubbing, Voices, Agents) com chave configurada e 38 guias oficiais em references/.
---

# ElevenLabs (Skill + MCP Embutido)

O servidor MCP `elevenlabs` já está conectado no OpenCode com as ferramentas:
- `text_to_speech`
- `speech_to_text`
- `text_to_sound_effects`
- `generate_music`
- `list_voices`
- `list_models`

Você também pode usar o CLI oficial (`npx -y @elevenlabs/cli@latest ...`) passando `ELEVENLABS_API_KEY` (já configurada no ambiente do MCP e em `.env.local` quando presente).

## Referências Oficiais Geradas (`references/`)
Leia `references/<sub-skill>/SKILL.md` conforme a operação desejada (ex.: `references/elevenlabs-text-to-speech/SKILL.md`, `references/elevenlabs-speech-to-text/SKILL.md`, `references/elevenlabs-music/SKILL.md`, `references/elevenlabs-sound-effects/SKILL.md`, `references/elevenlabs-agents/SKILL.md`, `references/elevenlabs-dubbing/SKILL.md`, `references/elevenlabs-say/SKILL.md`).
