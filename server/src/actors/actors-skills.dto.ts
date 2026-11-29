import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { ActorSkillCategory, ActorSkillDto, ActorSkillLevel } from './actors-skills.seed';
import type { ArenaAccentColor, ArenaTower } from './actors.seed';

export const VALID_SKILL_CATEGORIES: ActorSkillCategory[] = [
  'ENGINEERING',
  'ARCHITECTURE',
  'DESIGN',
  'STRATEGY',
  'COMMUNICATION',
  'AI_OPS',
  'CRAFT',
];

export class UpsertActorSkillDto {
  @ApiPropertyOptional({ description: 'Skill slug ID (auto-generated from name if omitted)' })
  id?: string;

  @ApiProperty({ description: 'Human-readable skill title', example: 'Реактивная архитектура и стримы' })
  name!: string;

  @ApiPropertyOptional({
    description: 'Skill category',
    enum: VALID_SKILL_CATEGORIES,
    default: 'ENGINEERING',
  })
  category?: ActorSkillCategory;

  @ApiPropertyOptional({
    description: 'Proficiency level from 1 (foundational) to 5 (master)',
    minimum: 1,
    maximum: 5,
    default: 4,
  })
  level?: ActorSkillLevel;

  @ApiPropertyOptional({ description: 'Brief portfolio description of how the character applies this skill' })
  description?: string;

  @ApiPropertyOptional({ description: 'Searchable keywords / tech tags', type: [String] })
  tags?: string[];

  @ApiPropertyOptional({ description: 'Highlight as primary/signature skill', default: false })
  isPrimary?: boolean;

  @ApiPropertyOptional({
    description: 'Origin of the skill record',
    enum: ['CANONICAL', 'CUSTOM', 'AGENT'],
    default: 'CUSTOM',
  })
  source?: 'CANONICAL' | 'CUSTOM' | 'AGENT';
}

export class MatchActorsForTaskDto {
  @ApiPropertyOptional({ description: 'Task title or free-text description to match against character skills' })
  task?: string;

  @ApiPropertyOptional({ description: 'Explicit skill names, IDs, categories, or tags required', type: [String] })
  requiredSkills?: string[];

  @ApiPropertyOptional({ description: 'Required working conditions (e.g. from a Proposal)', type: [String] })
  requiredConditions?: string[];

  @ApiPropertyOptional({ description: 'Preferred Space Tower', enum: ['FIRE', 'AIR', 'EARTH', 'WATER'] })
  tower?: ArenaTower;

  @ApiPropertyOptional({ description: 'Maximum matched heroes to return (1..24)', default: 5, minimum: 1, maximum: 24 })
  limit?: number;
}

export interface ActorTaskMatchDto {
  actor: {
    id: string;
    handle: string;
    name: string;
    title: string;
    avatarIcon: string;
    avatarImageUrl?: string | null;
    accentColor: ArenaAccentColor;
    tower?: ArenaTower;
    engineeringRole?: string;
    workConditions?: string[];
  };
  score: number;
  fitPercent: number;
  matchedSkills: ActorSkillDto[];
  matchedKeywords: string[];
  suggestedRole: string;
  reasons: string[];
}
