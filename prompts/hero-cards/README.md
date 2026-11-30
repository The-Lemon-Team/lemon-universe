# Hero Card & Avatar Image Prompts (`prompts/hero-cards`)

Cohesive image-generation prompt library for **all 24 canonical Lemon Universe characters** (`ACTORS_SEED`), created to support **Ansy's (`actor-ansy`)** visual cards and character art task.

## Source & Winning Style Reference

Explored from the project's previously saved prompts (originally committed in `67f6461` under `prompts/image-generation/` and now stored in `../lemon-heroes/prompts/image-generation/`):

- **Winning Cartoon Avatar Prompt:** `alisa-cartoon-nano-banana.md` — generated `public/avatars/alisa.png` (Gemini Nano Banana, stylized 2D/3D illustration inspired by *Arcane* and *Spider-Verse*, NOT photorealistic).
- **Ansy Template Prompt:** `ansy-cartoon-nano-banana.md` — defines the two-prompt format (**Prompt A** `1:1` square avatar + **Prompt B** showcase/alter-ego card).
- **Realistic Alternative Reference:** `alisa-realistic-v3.md` — generated `public/avatars/alisa-human.jpg` (cinematic realism).

### Why This Style Works Best for Hero Cards
1. **Unified Visual Anchor:** Every character shares the same *Arcane / Spider-Verse* painterly 2D/3D cel-shaded aesthetic so the whole cast looks like one cohesive deck.
2. **Readable Silhouette at Small Sizes (`Prompt A`, 1:1):** Tight head-and-shoulders framing, expressive face, signature accessories, and rim lighting stay crisp even in 40px–64px avatar badges.
3. **Rich Lore Storytelling (`Prompt B`, 3:4):** Vertical collectible card framing captures each hero's Tower aura (`FIRE`, `AIR`, `EARTH`, `WATER`), iconic props, and everyday/engineering role.
4. **Clean Generation Guardrails:** Explicit `NOT photorealistic`, `no text`, `no watermarks` prevents unwanted artifacts.

## Character Prompt Index (24 / 24)

| # | Actor ID | Name | Tower | Category | Prompt File |
|---|----------|------|-------|----------|-------------|
| 1 | `actor-alexey` | Алексей (в халате) / Alexey | — (Lead) | `HUMAN` | [actor-alexey.md](./actor-alexey.md) |
| 2 | `actor-baron` | Баррон из острова сокровищ / Baron | — | `MYTHIC` | [actor-baron.md](./actor-baron.md) |
| 3 | `actor-professor` | Профессор Разум / Professor Reason | `FIRE` | `SAGE` | [actor-professor.md](./actor-professor.md) |
| 4 | `actor-ginny` | Джинни / Ginny | — | `HUMAN` | [actor-ginny.md](./actor-ginny.md) |
| 5 | `actor-neurobi` | Нейроби / Neurobi | `EARTH` | `SAGE` | [actor-neurobi.md](./actor-neurobi.md) |
| 6 | `actor-hades` | Аид / Hades | `FIRE` | `MYTHIC` | [actor-hades.md](./actor-hades.md) |
| 7 | `actor-nick` | Ник / Nick | — | `HUMAN` | [actor-nick.md](./actor-nick.md) |
| 8 | `actor-starleader` | ТимЛид Старлидер / StarLeader | — | `SAGE` | [actor-starleader.md](./actor-starleader.md) |
| 9 | `actor-lemon-coder` | Программист (Lemon Team) | — | `HUMAN` | [actor-lemon-coder.md](./actor-lemon-coder.md) |
| 10 | `actor-antigravity-agent` | Antigravity Agent | — (`WATER` affinity) | `CYBER` | [actor-antigravity-agent.md](./actor-antigravity-agent.md) |
| 11 | `actor-zeus` | Зевс / Zeus | `EARTH` | `MYTHIC` | [actor-zeus.md](./actor-zeus.md) |
| 12 | `actor-poseidon` | Посейдон / Poseidon | `WATER` | `MYTHIC` | [actor-poseidon.md](./actor-poseidon.md) |
| 13 | `actor-alisa` | Алиса / Alisa | `EARTH` | `HUMAN` | [actor-alisa.md](./actor-alisa.md) |
| 14 | `actor-akin` | Акин / Akin | `FIRE` | `SAGE` | [actor-akin.md](./actor-akin.md) |
| 15 | `actor-sarah` | Сарра / Sarah | — | `HUMAN` | [actor-sarah.md](./actor-sarah.md) |
| 16 | `actor-billionaire` | Миллиардер / Billionaire | `EARTH` | `HUMAN` | [actor-billionaire.md](./actor-billionaire.md) |
| 17 | `actor-jung` | Карл Юнг / Carl Jung | `WATER` | `SAGE` | [actor-jung.md](./actor-jung.md) |
| 18 | `actor-jm-joint` | JM Joint | `WATER` | `HUMAN` | [actor-jm-joint.md](./actor-jm-joint.md) |
| 19 | `actor-shinigami` | Шинигами / Shinigami | — | `MYTHIC` | [actor-shinigami.md](./actor-shinigami.md) |
| 20 | `actor-easy` | Easy (Изи) | `AIR` | `HUMAN` | [actor-easy.md](./actor-easy.md) |
| 21 | `actor-ansy` | Анси / Ansy | `FIRE` | `HUMAN` | [actor-ansy.md](./actor-ansy.md) |
| 22 | `actor-yuka` | Юка / Yuka | `EARTH` | `MYTHIC` | [actor-yuka.md](./actor-yuka.md) |
| 23 | `actor-berkhoven` | Берховен / Berkhoven | `WATER` | `CYBER` | [actor-berkhoven.md](./actor-berkhoven.md) |
| 24 | `actor-yunosha` | Юноша / Yunosha | `AIR` | `HUMAN` | [actor-yunosha.md](./actor-yunosha.md) |

## Machine-Readable Index

- [`prompts.json`](./prompts.json) — JSON manifest containing all 24 actors with their `promptA` (1:1 avatar) and `promptB` (3:4 hero card) texts for batch scripts or Lemon Heroes Studio integration.

## Usage Notes

- **Recommended Generator:** Gemini Nano Banana (or any Imagen/Gemini image generator supporting stylized 2D/3D illustration).
- **Uploading Avatars & Cards:** Upload generated images through Lemon Heroes (`/heroes/:idOrHandle` or `/studio` batch uploader).
