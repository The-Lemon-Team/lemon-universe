import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import {
  ActorTaskMatchDto,
  MatchActorsForTaskDto,
  UpsertActorSkillDto,
  VALID_SKILL_CATEGORIES,
} from './actors-skills.dto';
import {
  ACTORS_SEED,
  ActorSkillCategory,
  ActorSkillDto,
  ActorSkillLevel,
  ArenaAccentColor,
  ArenaActorCardDto,
  ArenaActorCategory,
} from './actors.seed';

export interface ListActorsQuery {
  category?: string;
  search?: string;
  tower?: string;
  isLead?: string;
  skill?: string;
}

const VALID_SKILL_CATEGORY_SET = new Set<string>(VALID_SKILL_CATEGORIES);

const TOWER_NEEDLES: Record<string, string[]> = {
  FIRE: ['fire', 'огонь', 'башня огня'],
  AIR: ['air', 'воздух', 'башня воздуха'],
  EARTH: ['earth', 'земля', 'башня земли'],
  WATER: ['water', 'вода', 'башня воды'],
};

const SEED_BY_ID = new Map(ACTORS_SEED.map((a) => [a.id, a]));

@Injectable()
export class ActorsService implements OnModuleInit {
  private readonly logger = new Logger(ActorsService.name);
  private readonly memoryAvatars = new Map<string, string | null>();
  private readonly memorySkills = new Map<string, ActorSkillDto[]>();

  constructor(private readonly db: DatabaseService) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.db.query(`ALTER TABLE arena_actors ADD COLUMN IF NOT EXISTS avatar_image_url TEXT`);
      await this.db.query(
        `ALTER TABLE arena_actors ADD COLUMN IF NOT EXISTS skills JSONB NOT NULL DEFAULT '[]'::jsonb`,
      );
      await this.seedCanonicalActors();
    } catch (err) {
      this.logger.warn(
        `Actors seed skipped or failed (PostgreSQL offline?): ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  /** Idempotently ensures all canonical Lemon Universe character cards exist in PostgreSQL. */
  async seedCanonicalActors(): Promise<void> {
    for (const actor of ACTORS_SEED) {
      await this.db.query(
        `
          INSERT INTO arena_actors (
            id, handle, flow_id, owner_profile_id, name, title, category, category_label,
            avatar_icon, avatar_image_url, accent_color, rank_label, quote, paradox_philosophy, favorite_desire,
            affinities, skills, traits, sample_voices, is_lead, voice_pitch, voice_rate, voices_count
          ) VALUES (
            $1, $2, $3, $4::uuid, $5, $6, $7, $8,
            $9, $10, $11, $12, $13, $14, $15,
            $16, $17::jsonb, $18::jsonb, $19::jsonb, $20, $21, $22, $23
          )
          ON CONFLICT (id) DO UPDATE SET
            title = EXCLUDED.title,
            category_label = EXCLUDED.category_label,
            avatar_icon = EXCLUDED.avatar_icon,
            avatar_image_url = COALESCE(arena_actors.avatar_image_url, EXCLUDED.avatar_image_url),
            affinities = EXCLUDED.affinities,
            skills = CASE
              WHEN jsonb_array_length(COALESCE(arena_actors.skills, '[]'::jsonb)) = 0
              THEN EXCLUDED.skills
              ELSE arena_actors.skills
            END,
            voice_pitch = CASE WHEN arena_actors.voice_pitch = 1.0 THEN EXCLUDED.voice_pitch ELSE arena_actors.voice_pitch END,
            voice_rate = CASE WHEN arena_actors.voice_rate = 1.0 THEN EXCLUDED.voice_rate ELSE arena_actors.voice_rate END,
            voices_count = CASE WHEN arena_actors.voices_count = 0 THEN EXCLUDED.voices_count ELSE arena_actors.voices_count END
        `,
        [
          actor.id,
          actor.handle,
          actor.flowId,
          actor.ownerProfileId ?? null,
          actor.name,
          actor.title,
          actor.category,
          actor.categoryLabel,
          actor.avatarIcon,
          actor.avatarImageUrl ?? null,
          actor.accentColor,
          actor.rankLabel,
          actor.quote,
          actor.paradoxPhilosophy,
          actor.favoriteDesire,
          actor.affinities,
          JSON.stringify(actor.skills ?? []),
          JSON.stringify(actor.traits),
          JSON.stringify(actor.sampleVoices),
          actor.isLead,
          actor.voicePitch,
          actor.voiceRate,
          actor.voicesCount,
        ],
      );
    }
  }

  async setAvatarImageUrl(actorId: string, avatarImageUrl: string | null): Promise<void> {
    this.memoryAvatars.set(actorId, avatarImageUrl || null);
    try {
      await this.db.query(`ALTER TABLE arena_actors ADD COLUMN IF NOT EXISTS avatar_image_url TEXT`);
      await this.db.query(`UPDATE arena_actors SET avatar_image_url = $2 WHERE id = $1`, [
        actorId,
        avatarImageUrl,
      ]);
    } catch {
      // Memory fallback already updated above
    }
  }

  async findAll(query: ListActorsQuery = {}): Promise<ArenaActorCardDto[]> {
    let cards: ArenaActorCardDto[];
    try {
      const { rows } = await this.db.query(
        `
          SELECT
            id,
            handle,
            flow_id AS "flowId",
            owner_profile_id::text AS "ownerProfileId",
            name,
            title,
            category,
            category_label AS "categoryLabel",
            avatar_icon AS "avatarIcon",
            avatar_image_url AS "avatarImageUrl",
            accent_color AS "accentColor",
            rank_label AS "rankLabel",
            quote,
            paradox_philosophy AS "paradoxPhilosophy",
            favorite_desire AS "favoriteDesire",
            COALESCE(affinities, '{}'::text[]) AS affinities,
            COALESCE(skills, '[]'::jsonb) AS skills,
            traits,
            sample_voices AS "sampleVoices",
            is_lead AS "isLead",
            voice_pitch AS "voicePitch",
            voice_rate AS "voiceRate",
            voices_count AS "voicesCount",
            created_at AS "createdAt"
          FROM arena_actors
          ORDER BY is_lead DESC, created_at ASC, name ASC
        `,
      );
      cards = rows.length > 0 ? rows.map((row) => this.mapRowToCard(row)) : [...ACTORS_SEED];
    } catch {
      cards = ACTORS_SEED.map((a) => ({
        ...a,
        avatarImageUrl: this.memoryAvatars.has(a.id)
          ? (this.memoryAvatars.get(a.id) ?? null)
          : (a.avatarImageUrl ?? null),
        skills: this.memorySkills.get(a.id) ?? a.skills ?? [],
      }));
    }

    return this.filterCards(cards, query);
  }

  async findOne(idOrHandle: string): Promise<ArenaActorCardDto> {
    const clean = (idOrHandle || '').trim();
    if (!clean) {
      throw new NotFoundException('Идентификатор персонажа обязателен.');
    }

    try {
      const { rows } = await this.db.query(
        `
          SELECT
            id,
            handle,
            flow_id AS "flowId",
            owner_profile_id::text AS "ownerProfileId",
            name,
            title,
            category,
            category_label AS "categoryLabel",
            avatar_icon AS "avatarIcon",
            avatar_image_url AS "avatarImageUrl",
            accent_color AS "accentColor",
            rank_label AS "rankLabel",
            quote,
            paradox_philosophy AS "paradoxPhilosophy",
            favorite_desire AS "favoriteDesire",
            COALESCE(affinities, '{}'::text[]) AS affinities,
            COALESCE(skills, '[]'::jsonb) AS skills,
            traits,
            sample_voices AS "sampleVoices",
            is_lead AS "isLead",
            voice_pitch AS "voicePitch",
            voice_rate AS "voiceRate",
            voices_count AS "voicesCount",
            created_at AS "createdAt"
          FROM arena_actors
          WHERE id = $1 OR LOWER(handle) = LOWER($1)
          LIMIT 1
        `,
        [clean],
      );
      if (rows[0]) {
        return this.mapRowToCard(rows[0]);
      }
    } catch {
      // Fallback to in-memory seed below when DB is unavailable
    }

    const fromSeed = ACTORS_SEED.find(
      (a) => a.id === clean || a.handle.toLowerCase() === clean.toLowerCase(),
    );
    if (!fromSeed) {
      throw new NotFoundException(`Персонаж '${clean}' не найден.`);
    }
    const hasMemAvatar = this.memoryAvatars.has(fromSeed.id);
    const memAvatar = this.memoryAvatars.get(fromSeed.id) ?? null;
    const memSkills = this.memorySkills.get(fromSeed.id);
    return {
      ...fromSeed,
      ...(hasMemAvatar ? { avatarImageUrl: memAvatar } : {}),
      ...(memSkills !== undefined ? { skills: memSkills } : {}),
    };
  }

  mapRowToCard(row: any): ArenaActorCardDto {
    const seed = SEED_BY_ID.get(row.id);
    const traits = (row.traits && typeof row.traits === 'object' ? row.traits : {}) as Record<string, any>;
    const sampleVoices = (
      row.sampleVoices && typeof row.sampleVoices === 'object' ? row.sampleVoices : {}
    ) as Record<string, any>;

    return {
      id: row.id,
      handle: row.handle,
      flowId: row.flowId || seed?.flowId || `flow-${row.id}`,
      ownerProfileId: row.ownerProfileId ?? seed?.ownerProfileId ?? null,
      name: row.name,
      title: row.title,
      category: (row.category || seed?.category || 'HUMAN') as ArenaActorCategory,
      categoryLabel: row.categoryLabel || seed?.categoryLabel || '',
      avatarIcon: row.avatarIcon || seed?.avatarIcon || 'person',
      avatarImageUrl: this.memoryAvatars.has(row.id)
        ? (this.memoryAvatars.get(row.id) ?? null)
        : (row.avatarImageUrl ?? seed?.avatarImageUrl ?? null),
      accentColor: (row.accentColor || seed?.accentColor || 'amber') as ArenaAccentColor,
      rankLabel: row.rankLabel || seed?.rankLabel || '',
      quote: row.quote || seed?.quote || '',
      paradoxPhilosophy: row.paradoxPhilosophy || seed?.paradoxPhilosophy || '',
      favoriteDesire: row.favoriteDesire || seed?.favoriteDesire || '',
      affinities: Array.isArray(row.affinities) ? row.affinities : seed?.affinities || [],
      skills:
        this.memorySkills.get(row.id) ??
        (Array.isArray(row.skills) && row.skills.length > 0 ? row.skills : seed?.skills ?? []),
      ...(row.tower || seed?.tower ? { tower: row.tower || seed?.tower } : {}),
      ...(row.engineeringRole || seed?.engineeringRole
        ? { engineeringRole: row.engineeringRole || seed?.engineeringRole }
        : {}),
      ...(row.everydayRole || seed?.everydayRole
        ? { everydayRole: row.everydayRole || seed?.everydayRole }
        : {}),
      ...(Array.isArray(row.workConditions)
        ? { workConditions: row.workConditions }
        : seed?.workConditions
          ? { workConditions: seed.workConditions }
          : {}),
      traits: {
        charisma: Number(traits.charisma ?? seed?.traits.charisma ?? 80),
        analytical: Number(traits.analytical ?? seed?.traits.analytical ?? 80),
        rebelVersus: Number(traits.rebelVersus ?? seed?.traits.rebelVersus ?? 50),
      },
      voicePitch: Number(row.voicePitch ?? seed?.voicePitch ?? 1.0),
      voiceRate: Number(row.voiceRate ?? seed?.voiceRate ?? 1.0),
      sampleVoices: {
        support: String(sampleVoices.support ?? seed?.sampleVoices.support ?? ''),
        counter: String(sampleVoices.counter ?? seed?.sampleVoices.counter ?? ''),
        paradox: String(sampleVoices.paradox ?? seed?.sampleVoices.paradox ?? ''),
      },
      isLead: Boolean(row.isLead),
      voicesCount: Number(row.voicesCount ?? seed?.voicesCount ?? 0),
      ...(row.createdAt ? { createdAt: new Date(row.createdAt).toISOString() } : {}),
    };
  }

  filterCards(cards: ArenaActorCardDto[], query: ListActorsQuery): ArenaActorCardDto[] {
    const category = query.category?.trim().toUpperCase();
    const search = query.search?.trim().toLowerCase();
    const tower = query.tower?.trim().toUpperCase();
    const isLeadParam = query.isLead?.trim().toLowerCase();
    const skillNeedle = query.skill?.trim().toLowerCase();

    return cards.filter((actor) => {
      if (category && category !== 'ALL' && actor.category.toUpperCase() !== category) {
        return false;
      }
      if (isLeadParam === 'true' && !actor.isLead) return false;
      if (isLeadParam === 'false' && actor.isLead) return false;

      if (tower) {
        if (actor.tower && actor.tower.toUpperCase() === tower) {
          // matched explicitly by canonical tower assignment
        } else {
          const needles = TOWER_NEEDLES[tower] ?? [tower.toLowerCase()];
          const haystack = `${actor.title} ${actor.categoryLabel} ${actor.affinities.join(' ')}`.toLowerCase();
          if (!needles.some((needle) => haystack.includes(needle))) {
            return false;
          }
        }
      }

      if (skillNeedle) {
        const skills = actor.skills ?? [];
        const matched = skills.some((s) => {
          const hay = `${s.id} ${s.name} ${s.category} ${s.description ?? ''} ${s.tags.join(' ')}`.toLowerCase();
          return hay.includes(skillNeedle);
        });
        if (!matched) {
          return false;
        }
      }

      if (search) {
        const skillsHaystack = (actor.skills ?? []).flatMap((s) => [
          s.id,
          s.name,
          s.category,
          s.description ?? '',
          ...s.tags,
        ]);
        const haystack = [
          actor.id,
          actor.handle,
          actor.name,
          actor.title,
          actor.categoryLabel,
          actor.rankLabel,
          actor.quote,
          actor.favoriteDesire,
          actor.engineeringRole ?? '',
          actor.everydayRole ?? '',
          ...(actor.workConditions ?? []),
          ...actor.affinities,
          ...skillsHaystack,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(search)) {
          return false;
        }
      }

      return true;
    });
  }

  async getSkills(idOrHandle: string): Promise<{ actorId: string; actorName: string; skills: ActorSkillDto[] }> {
    const actor = await this.findOne(idOrHandle);
    return {
      actorId: actor.id,
      actorName: actor.name,
      skills: actor.skills ?? [],
    };
  }

  async upsertSkill(
    idOrHandle: string,
    dto: UpsertActorSkillDto,
  ): Promise<{ actorId: string; skill: ActorSkillDto; skills: ActorSkillDto[] }> {
    const name = dto.name?.trim();
    if (!name) {
      throw new BadRequestException('Название навыка (name) обязательно.');
    }

    const actor = await this.findOne(idOrHandle);
    const currentSkills = [...(actor.skills ?? [])];
    const generatedId = name
      .toLowerCase()
      .replace(/[^a-zа-яё0-9]+/gi, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48);
    const skillId = (dto.id?.trim() || generatedId || `skill-${Date.now()}`).toLowerCase();

    const rawCategory = (dto.category || 'ENGINEERING').trim().toUpperCase();
    const category: ActorSkillCategory = VALID_SKILL_CATEGORY_SET.has(rawCategory)
      ? (rawCategory as ActorSkillCategory)
      : 'ENGINEERING';

    const rawLevel = Number(dto.level ?? 4);
    const level = Math.min(5, Math.max(1, Math.round(Number.isFinite(rawLevel) ? rawLevel : 4))) as ActorSkillLevel;

    const tags = Array.isArray(dto.tags)
      ? Array.from(new Set(dto.tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean)))
      : [];

    const existingIdx = currentSkills.findIndex((s) => s.id === skillId);
    const nextSkill: ActorSkillDto = {
      id: skillId,
      name,
      category,
      level,
      ...(dto.description?.trim() ? { description: dto.description.trim() } : {}),
      tags,
      isPrimary: dto.isPrimary ?? (existingIdx >= 0 ? currentSkills[existingIdx].isPrimary : false),
      source: dto.source ?? (existingIdx >= 0 ? currentSkills[existingIdx].source ?? 'CUSTOM' : 'CUSTOM'),
    };

    if (existingIdx >= 0) {
      currentSkills[existingIdx] = nextSkill;
    } else {
      currentSkills.unshift(nextSkill);
    }

    await this.saveActorSkills(actor.id, currentSkills);
    return { actorId: actor.id, skill: nextSkill, skills: currentSkills };
  }

  async deleteSkill(
    idOrHandle: string,
    skillId: string,
  ): Promise<{ actorId: string; deleted: boolean; skills: ActorSkillDto[] }> {
    const actor = await this.findOne(idOrHandle);
    const cleanSkillId = (skillId || '').trim().toLowerCase();
    const currentSkills = actor.skills ?? [];
    const nextSkills = currentSkills.filter((s) => s.id.toLowerCase() !== cleanSkillId);
    if (nextSkills.length === currentSkills.length) {
      throw new NotFoundException(`Навык '${skillId}' не найден у персонажа '${actor.id}'.`);
    }
    await this.saveActorSkills(actor.id, nextSkills);
    return { actorId: actor.id, deleted: true, skills: nextSkills };
  }

  private async saveActorSkills(actorId: string, skills: ActorSkillDto[]): Promise<void> {
    this.memorySkills.set(actorId, skills);
    try {
      await this.db.query(
        `ALTER TABLE arena_actors ADD COLUMN IF NOT EXISTS skills JSONB NOT NULL DEFAULT '[]'::jsonb`,
      );
      await this.db.query(`UPDATE arena_actors SET skills = $2::jsonb WHERE id = $1`, [
        actorId,
        JSON.stringify(skills),
      ]);
    } catch {
      // Memory fallback already updated above
    }
  }

  async matchForTask(dto: MatchActorsForTaskDto): Promise<ActorTaskMatchDto[]> {
    const actors = await this.findAll();
    const rawParts = [dto.task, ...(dto.requiredSkills ?? []), ...(dto.requiredConditions ?? [])]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    const tokens = Array.from(
      new Set(rawParts.split(/[^a-zа-яё0-9_-]+/i).filter((t) => t.length >= 2)),
    );
    const explicitSkills = (dto.requiredSkills ?? [])
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const towerPref = dto.tower?.trim().toUpperCase();
    const limit = Math.min(24, Math.max(1, Number(dto.limit ?? 5)));

    const scored: ActorTaskMatchDto[] = actors.map((actor) => {
      const skills = actor.skills ?? [];
      let score = 0;
      const matchedSkills: ActorSkillDto[] = [];
      const matchedKeywords = new Set<string>();
      const reasons: string[] = [];

      for (const skill of skills) {
        const skillHaystack = `${skill.id} ${skill.name} ${skill.category} ${skill.description ?? ''} ${skill.tags.join(' ')}`.toLowerCase();
        let hits = 0;

        for (const req of explicitSkills) {
          if (skillHaystack.includes(req) || skill.category.toLowerCase() === req) {
            hits += 2;
            matchedKeywords.add(req);
          }
        }
        for (const tok of tokens) {
          if (tok.length >= 3 && skillHaystack.includes(tok)) {
            hits += 1;
            matchedKeywords.add(tok);
          }
        }

        if (hits > 0) {
          matchedSkills.push(skill);
          score += skill.level * 5 + (skill.isPrimary ? 5 : 0) + hits * 6;
          reasons.push(`Навык [${skill.level}/5]: ${skill.name}`);
        }
      }

      const roleAndCondHaystack = [
        actor.engineeringRole ?? '',
        actor.everydayRole ?? '',
        ...(actor.workConditions ?? []),
        ...actor.affinities,
        actor.title,
      ]
        .join(' ')
        .toLowerCase();

      for (const tok of tokens) {
        if (tok.length >= 3 && roleAndCondHaystack.includes(tok)) {
          score += 4;
          matchedKeywords.add(tok);
        }
      }

      for (const cond of actor.workConditions ?? []) {
        const condLower = cond.toLowerCase();
        if (tokens.some((tok) => tok.length >= 4 && condLower.includes(tok))) {
          reasons.push(`Условие: ${cond}`);
          break;
        }
      }

      if (towerPref && actor.tower?.toUpperCase() === towerPref) {
        score += 12;
        reasons.push(`Башня ${towerPref}`);
      }

      const topSkill = matchedSkills[0] ?? skills.find((s) => s.isPrimary) ?? skills[0];
      const suggestedRole = topSkill?.name || actor.engineeringRole || actor.title;

      return {
        actor: {
          id: actor.id,
          handle: actor.handle,
          name: actor.name,
          title: actor.title,
          avatarIcon: actor.avatarIcon,
          avatarImageUrl: actor.avatarImageUrl ?? null,
          accentColor: actor.accentColor,
          tower: actor.tower,
          engineeringRole: actor.engineeringRole,
          workConditions: actor.workConditions,
        },
        score,
        fitPercent: Math.min(100, Math.round((score / 60) * 100)),
        matchedSkills,
        matchedKeywords: Array.from(matchedKeywords),
        suggestedRole,
        reasons: reasons.slice(0, 4),
      };
    });

    return scored
      .filter((item) => item.score > 0 || tokens.length === 0)
      .sort((a, b) => b.score - a.score || b.matchedSkills.length - a.matchedSkills.length)
      .slice(0, limit);
  }
}
