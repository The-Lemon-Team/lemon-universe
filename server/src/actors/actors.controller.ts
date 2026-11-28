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
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  CreateCharacterViewNoteDto,
  CreateShowcaseAssetDto,
  UpdateShowcaseAssetDto,
} from './actors-showcase.dto';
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
  findAll(@Query() query: ListActorsQuery) {
    return this.actorsService.findAll(query);
  }

  @Get(':idOrHandle')
  @ApiOperation({ summary: 'Get a character card by ID or handle' })
  @ApiParam({ name: 'idOrHandle' })
  findOne(@Param('idOrHandle') idOrHandle: string) {
    return this.actorsService.findOne(idOrHandle);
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
}
