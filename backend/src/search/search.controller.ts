import {
  Controller,
  Get,
  Query,
} from "@nestjs/common";

import { GlobalSearchDto } from "./dto/global-search.dto";
import { SearchService } from "./search.service";

@Controller("search")
export class SearchController {
  constructor(
    private readonly searchService: SearchService,
  ) {}

  @Get()
  globalSearch(
    @Query() dto: GlobalSearchDto,
  ) {
    return this.searchService.globalSearch(dto);
  }

  @Get("suggestions")
  getSuggestions(
    @Query() dto: GlobalSearchDto,
  ) {
    return this.searchService.getSuggestions(dto);
  }
}