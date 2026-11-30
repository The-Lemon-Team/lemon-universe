import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Optional,
  Param,
  Patch,
  Post,
  Query,
  ServiceUnavailableException,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { UploadedBinaryFile } from '../seasons/media.controller';
import {
  CreateCharacterViewNoteDto,
  CreateShowcaseAssetDto,
  CreateShowcaseAssetsBatchDto,
  SetCharacterAvatarDto,
  UpdateShowcaseAssetDto,
} from './actors-showcase.dto';
import { MatchActorsForTaskDto, UpsertActorSkillDto } from './actors-skills.dto';
import { ActorsShowcaseService } from './actors-showcase.service';
import { ActorsService, ListActorsQuery } from './actors.service';

@ApiTags('actors')
@Controller('actors')
export class ActorsController {
  constructor(
    private readonly actorsService: ActorsService,
    @Optional() private readonly showcaseService?: ActorsShowcaseService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List Lemon Universe characters with optional filters' })
  @ApiQuery({ name: 'category', required: false })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'tower', required: false, enum: ['FIRE', 'AIR', 'EARTH', 'WATER'] })
  @ApiQuery({ name: 'isLead', required: false, type: Boolean })
  @ApiQuery({ name: 'skill', required: false, description: 'Filter by skill name, id, category, or tag' })
  findAll(@Query() query: ListActorsQuery) {
    return this.actorsService.findAll(query);
  }

  @Get('match')
  @ApiOperation({ summary: 'Recommend and rank heroes for a task based on skills and work conditions' })
  @ApiQuery({ name: 'task', required: false })
  @ApiQuery({ name: 'skills', required: false, description: 'Comma-separated skill tags/names' })
  @ApiQuery({ name: 'tower', required: false, enum: ['FIRE', 'AIR', 'EARTH', 'WATER'] })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  matchByQuery(
    @Query('task') task?: string,
    @Query('skills') skills?: string,
    @Query('tower') tower?: 'FIRE' | 'AIR' | 'EARTH' | 'WATER',
    @Query('limit') limit?: string,
  ) {
    const requiredSkills = skills
      ? skills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : undefined;
    return this.actorsService.matchForTask({
      task,
      requiredSkills,
      tower,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Post('match')
  @ApiOperation({ summary: 'Match and rank heroes for a task or proposal using character skills' })
  @ApiBody({ type: MatchActorsForTaskDto })
  matchByBody(@Body() dto: MatchActorsForTaskDto) {
    return this.actorsService.matchForTask(dto);
  }

  @Get(':idOrHandle')
  @ApiOperation({ summary: 'Get a character card by ID or handle' })
  @ApiParam({ name: 'idOrHandle' })
  findOne(@Param('idOrHandle') idOrHandle: string) {
    return this.actorsService.findOne(idOrHandle);
  }

  @Get(':idOrHandle/skills')
  @ApiOperation({ summary: 'Get structured portfolio skills for a character' })
  @ApiParam({ name: 'idOrHandle' })
  getSkills(@Param('idOrHandle') idOrHandle: string) {
    return this.actorsService.getSkills(idOrHandle);
  }

  @Post(':idOrHandle/skills')
  @ApiOperation({ summary: 'Add or update a portfolio skill on a character' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiBody({ type: UpsertActorSkillDto })
  upsertSkill(@Param('idOrHandle') idOrHandle: string, @Body() dto: UpsertActorSkillDto) {
    return this.actorsService.upsertSkill(idOrHandle, dto);
  }

  @Delete(':idOrHandle/skills/:skillId')
  @ApiOperation({ summary: 'Remove a skill from a character portfolio' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiParam({ name: 'skillId' })
  deleteSkill(@Param('idOrHandle') idOrHandle: string, @Param('skillId') skillId: string) {
    return this.actorsService.deleteSkill(idOrHandle, skillId);
  }

  @Get(':idOrHandle/showcase')
  @ApiOperation({ summary: 'Get Character Showcase (assets, worldview notes, development vectors, and Seasons feed)' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiQuery({ name: 'slot', required: false, enum: ['HERO_BANNER', 'ATTENTION_HOOK', 'VECTOR_EXAMPLE', 'DECISION_CARD', 'GALLERY'] })
  @ApiQuery({ name: 'intent', required: false, enum: ['showcase', 'support', 'counter', 'paradox', 'summary'] })
  @ApiQuery({ name: 'vectorTag', required: false })
  @ApiQuery({ name: 'includeSeasons', required: false, type: Boolean })
  getShowcase(
    @Param('idOrHandle') idOrHandle: string,
    @Query('slot') slot?: string,
    @Query('intent') intent?: string,
    @Query('vectorTag') vectorTag?: string,
    @Query('includeSeasons') includeSeasons?: string,
    @Headers('x-profile-id') profileId?: string,
  ) {
    if (!this.showcaseService) {
      throw new ServiceUnavailableException('Character Showcase service is unavailable.');
    }
    return this.showcaseService.getShowcase(idOrHandle, {
      slot,
      intent,
      vectorTag,
      includeSeasons: includeSeasons === 'true',
      profileId,
    });
  }

  @Post(':idOrHandle/showcase/assets')
  @ApiOperation({ summary: 'Add or upload an asset into a character Showcase store' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiBody({ type: CreateShowcaseAssetDto })
  addShowcaseAsset(
    @Param('idOrHandle') idOrHandle: string,
    @Body() dto: CreateShowcaseAssetDto,
  ) {
    if (!this.showcaseService) {
      throw new ServiceUnavailableException('Character Showcase service is unavailable.');
    }
    return this.showcaseService.addAsset(idOrHandle, dto);
  }

  @Post(':idOrHandle/showcase/assets/batch')
  @ApiOperation({ summary: 'Upload or attach multiple assets at once into a character Showcase store' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiBody({ type: CreateShowcaseAssetsBatchDto })
  addShowcaseAssetsBatch(
    @Param('idOrHandle') idOrHandle: string,
    @Body() dto: CreateShowcaseAssetsBatchDto,
  ) {
    if (!this.showcaseService) {
      throw new ServiceUnavailableException('Character Showcase service is unavailable.');
    }
    return this.showcaseService.addAssetsBatch(idOrHandle, dto);
  }

  @Patch(':idOrHandle/showcase/assets/:assetId')
  @ApiOperation({ summary: 'Update slot, intent, vectorTag, or featured state of a Showcase asset' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiParam({ name: 'assetId' })
  @ApiBody({ type: UpdateShowcaseAssetDto })
  updateShowcaseAsset(
    @Param('idOrHandle') idOrHandle: string,
    @Param('assetId') assetId: string,
    @Body() dto: UpdateShowcaseAssetDto,
  ) {
    if (!this.showcaseService) {
      throw new ServiceUnavailableException('Character Showcase service is unavailable.');
    }
    return this.showcaseService.updateAsset(idOrHandle, assetId, dto);
  }

  @Delete(':idOrHandle/showcase/assets/:assetId')
  @ApiOperation({ summary: 'Remove an asset from a character Showcase store' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiParam({ name: 'assetId' })
  deleteShowcaseAsset(
    @Param('idOrHandle') idOrHandle: string,
    @Param('assetId') assetId: string,
  ) {
    if (!this.showcaseService) {
      throw new ServiceUnavailableException('Character Showcase service is unavailable.');
    }
    return this.showcaseService.deleteAsset(idOrHandle, assetId);
  }

  @Post(':idOrHandle/views')
  @ApiOperation({ summary: 'Publish a character view/vector note synced to Lemon Seasons' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiBody({ type: CreateCharacterViewNoteDto })
  createViewNote(
    @Param('idOrHandle') idOrHandle: string,
    @Body() dto: CreateCharacterViewNoteDto,
    @Headers('x-profile-id') profileId?: string,
  ) {
    if (!this.showcaseService) {
      throw new ServiceUnavailableException('Character Showcase service is unavailable.');
    }
    return this.showcaseService.createViewNote(idOrHandle, dto, profileId);
  }

  @Post(':idOrHandle/avatar')
  @ApiOperation({ summary: 'Upload or assign a real PNG/JPG/WebP avatar image (multipart file, dataBase64, url, or showcaseAssetId)' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiBody({ type: SetCharacterAvatarDto })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 15 * 1024 * 1024 } }))
  setCharacterAvatar(
    @Param('idOrHandle') idOrHandle: string,
    @Body() dto: SetCharacterAvatarDto,
    @UploadedFile() file?: UploadedBinaryFile,
  ) {
    if (!this.showcaseService) {
      throw new ServiceUnavailableException('Character Showcase service is unavailable.');
    }
    return this.showcaseService.setCharacterAvatar(idOrHandle, dto, file);
  }

  @Delete(':idOrHandle/avatar')
  @ApiOperation({ summary: 'Delete custom avatar image and revert character to default SVG avatar' })
  @ApiParam({ name: 'idOrHandle' })
  deleteCharacterAvatar(@Param('idOrHandle') idOrHandle: string) {
    if (!this.showcaseService) {
      throw new ServiceUnavailableException('Character Showcase service is unavailable.');
    }
    return this.showcaseService.deleteCharacterAvatar(idOrHandle);
  }
}
