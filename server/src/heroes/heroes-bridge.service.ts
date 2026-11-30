import { Injectable, NotFoundException } from '@nestjs/common';
import {
  ActorTaskMatchDto,
  ArenaActorCardDto,
  HeroesApiClient,
  ListHeroesQuery,
  MatchHeroesForTaskInput,
} from '@lemon/heroes-sdk';

@Injectable()
export class HeroesBridgeService {
  public readonly heroesApiUrl: string;
  private readonly client: HeroesApiClient;

  constructor() {
    this.heroesApiUrl = (process.env.LEMON_HEROES_API_URL || 'http://127.0.0.1:3050/api').replace(
      /\/+$/,
      '',
    );
    this.client = new HeroesApiClient({
      baseUrl: this.heroesApiUrl,
      timeoutMs: 2500,
      fallbackToSeeds: true,
    });
  }

  findAll(query: ListHeroesQuery = {}): Promise<ArenaActorCardDto[]> {
    return this.client.listHeroes(query);
  }

  async findOne(idOrHandle: string): Promise<ArenaActorCardDto> {
    const clean = (idOrHandle || '').trim();
    if (!clean) {
      throw new NotFoundException('Идентификатор персонажа обязателен.');
    }
    const hero = await this.client.getHero(clean);
    if (!hero) {
      throw new NotFoundException(`Персонаж '${clean}' не найден.`);
    }
    return hero;
  }

  matchForTask(input: MatchHeroesForTaskInput): Promise<ActorTaskMatchDto[]> {
    return this.client.matchForTask(input);
  }
}
