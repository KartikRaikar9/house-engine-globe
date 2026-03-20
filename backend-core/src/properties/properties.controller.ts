import { Controller, Get, Param, Query } from '@nestjs/common';
import { PropertiesService, SearchFilters } from './properties.service';

@Controller('properties')
export class PropertiesController {
  constructor(private propertiesService: PropertiesService) {}

  @Get('search/hybrid')
  async searchHybrid(@Query() query: Record<string, string | undefined>) {
    const parseNum = (value?: string): number | undefined => {
      if (value === undefined || value === null || value === '') {
        return undefined;
      }
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : undefined;
    };

    const filters: SearchFilters = {
      title: query.title ?? query.q,
      minPrice: parseNum(query.minPrice ?? query.min_price),
      maxPrice: parseNum(query.maxPrice ?? query.max_price),
      minBhk: parseNum(query.minBhk ?? query.min_bhk),
      maxBhk: parseNum(query.maxBhk ?? query.max_bhk),
      city: query.city,
      locality: query.locality,
      limit: parseNum(query.limit),
      offset: parseNum(query.offset),
    };

    return this.propertiesService.searchHybrid(filters);
  }

  @Get(':id')
  async getById(@Param('id') id: string) {
    return this.propertiesService.getById(id);
  }
}
