import { Controller, Get, Query } from '@nestjs/common';
import { PropertiesService, SearchFilters } from './properties.service';

@Controller('properties')
export class PropertiesController {
  constructor(private propertiesService: PropertiesService) {}

  @Get('search/hybrid')
  async searchHybrid(@Query() query: SearchFilters) {
    return this.propertiesService.searchHybrid(query);
  }

  @Get(':id')
  async getById(@Query('id') id: string) {
    return this.propertiesService.getById(id);
  }
}
