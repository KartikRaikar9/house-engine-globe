import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { RecommendationsService } from './recommendations.service';
import { Property } from '../properties/property.entity';

@Controller('properties')
export class RecommendationsController {
  constructor(private readonly recommendationsService: RecommendationsService) {}

  @Get(':id/similar')
  async getSimilar(
    @Param('id') id: string,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
  ): Promise<Property[]> {
    const lim = Number.isFinite(limit as number) && (limit as number) > 0 ? (limit as number) : 10;
    return this.recommendationsService.findSimilar(id, lim);
  }
}

