import { Body, Controller, Get, MessageEvent, Param, Post, Query, Sse } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { map, Observable } from 'rxjs';
import {
  CreateProposalDto,
  InspireProposalDto,
  ResolveProposalVerdictDto,
  SubmitProposalBidDto,
} from './proposals.dto';
import { ListProposalsQuery, ProposalsService } from './proposals.service';

@ApiTags('proposals')
@Controller('proposals')
export class ProposalsController {
  constructor(private readonly proposalsService: ProposalsService) {}

  @Get()
  @ApiOperation({ summary: 'List project proposals with optional filters' })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'authorActorId', required: false })
  @ApiQuery({ name: 'tower', required: false, enum: ['FIRE', 'AIR', 'EARTH', 'WATER'] })
  @ApiQuery({ name: 'projectKey', required: false })
  @ApiQuery({ name: 'search', required: false })
  listProposals(@Query() query: ListProposalsQuery) {
    return this.proposalsService.listProposals(query);
  }

  @Get('seasons/leaders')
  @ApiOperation({ summary: 'Get aggregated Season leadership & inspiration leaderboard' })
  getSeasonLeaderboard() {
    return this.proposalsService.getSeasonLeaderboard();
  }

  @Sse('stream/events')
  @ApiOperation({ summary: 'Reactive Flow-as-Mediator SSE stream for proposal & bid updates' })
  streamEvents(): Observable<MessageEvent> {
    return this.proposalsService.events$.pipe(
      map((evt) => ({
        id: evt.eventId,
        type: evt.eventType,
        data: evt,
      })),
    );
  }

  @Get(':id/recommended-heroes')
  @ApiOperation({ summary: 'Recommend and rank heroes for a proposal based on character skills and conditions' })
  @ApiParam({ name: 'id' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  recommendHeroes(@Param('id') id: string, @Query('limit') limit?: string) {
    return this.proposalsService.recommendHeroesForProposal(id, limit ? Number(limit) : 6);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single proposal with bids and verdict assignments' })
  @ApiParam({ name: 'id' })
  getProposal(@Param('id') id: string) {
    return this.proposalsService.getProposal(id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new character or tower proposal' })
  @ApiBody({ type: CreateProposalDto })
  createProposal(@Body() dto: CreateProposalDto) {
    return this.proposalsService.createProposal(dto);
  }

  @Post(':id/bids')
  @ApiOperation({ summary: 'Submit a bid with proposed role, split, and execution conditions' })
  @ApiParam({ name: 'id' })
  @ApiBody({ type: SubmitProposalBidDto })
  submitBid(@Param('id') id: string, @Body() dto: SubmitProposalBidDto) {
    return this.proposalsService.submitBid(id, dto);
  }

  @Post(':id/verdict')
  @ApiOperation({ summary: 'Resolve a council verdict, assign split roles, or split by Zeus' })
  @ApiParam({ name: 'id' })
  @ApiBody({ type: ResolveProposalVerdictDto })
  resolveVerdict(@Param('id') id: string, @Body() dto: ResolveProposalVerdictDto) {
    return this.proposalsService.resolveVerdict(id, dto);
  }

  @Post(':id/inspire')
  @ApiOperation({ summary: 'Boost proposal inspiration score and implicit resource' })
  @ApiParam({ name: 'id' })
  @ApiBody({ type: InspireProposalDto })
  boostInspiration(@Param('id') id: string, @Body() dto: InspireProposalDto) {
    return this.proposalsService.boostInspiration(id, dto);
  }
}
