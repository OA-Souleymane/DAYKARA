import { Controller, Get, Post, Patch, Delete, Body, Param, Query, Req, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { ShopsService } from './shops.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { PermissionsGuard, RequirePermissions } from '../admin-security/permissions.guard';
import { CreateShopCategoryDto } from './dto/create-shop-category.dto';
import { UpdateShopCategoryDto } from './dto/update-shop-category.dto';
import { CreateShopDto } from './dto/create-shop.dto';
import { UpdateShopDto } from './dto/update-shop.dto';
import { SearchShopsDto } from './dto/search-shops.dto';
import { VerifyShopDto } from './dto/verify-shop.dto';
type AuthenticatedRequest = {user:{id:string;role:UserRole}};
@Controller('shops')
export class ShopsController {
 constructor(private readonly shopsService: ShopsService) {}
 @Get('categories') findAllCategories(){return this.shopsService.findAllCategories();}
 @Get('admin/categories') @UseGuards(JwtAuthGuard,RolesGuard,PermissionsGuard) @Roles(UserRole.ADMIN) @RequirePermissions('shop_categories.read')
 findAllAdminCategories(){return this.shopsService.findAllAdminCategories();}
 @Get('admin/categories/:id') @UseGuards(JwtAuthGuard,RolesGuard,PermissionsGuard) @Roles(UserRole.ADMIN) @RequirePermissions('shop_categories.read')
 findCategoryById(@Param('id',ParseUUIDPipe) id:string){return this.shopsService.findCategoryById(id);}
 @Post('admin/categories') @UseGuards(JwtAuthGuard,RolesGuard,PermissionsGuard) @Roles(UserRole.ADMIN) @RequirePermissions('shop_categories.create')
 createCategory(@Body() dto:CreateShopCategoryDto,@Req() req:AuthenticatedRequest){return this.shopsService.createCategory(dto,req.user.id);}
 @Patch('admin/categories/:id') @UseGuards(JwtAuthGuard,RolesGuard,PermissionsGuard) @Roles(UserRole.ADMIN) @RequirePermissions('shop_categories.update')
 updateCategory(@Param('id',ParseUUIDPipe) id:string,@Body() dto:UpdateShopCategoryDto,@Req() req:AuthenticatedRequest){return this.shopsService.updateCategory(id,dto,req.user.id);}
 @Patch('admin/categories/:id/toggle') @UseGuards(JwtAuthGuard,RolesGuard,PermissionsGuard) @Roles(UserRole.ADMIN) @RequirePermissions('shop_categories.toggle')
 toggleCategoryStatus(@Param('id',ParseUUIDPipe) id:string,@Req() req:AuthenticatedRequest){return this.shopsService.toggleCategoryStatus(id,req.user.id);}
 @Delete('admin/categories/:id') @UseGuards(JwtAuthGuard,RolesGuard,PermissionsGuard) @Roles(UserRole.ADMIN) @RequirePermissions('shop_categories.delete')
 deleteCategory(@Param('id',ParseUUIDPipe) id:string,@Req() req:AuthenticatedRequest){return this.shopsService.deleteCategory(id,req.user.id);}
 @Get() findAllShops(@Query() dto:SearchShopsDto){return this.shopsService.findAllShops(dto);}
 @Get('nearby') findNearbyShops(@Query() dto:SearchShopsDto){return this.shopsService.findNearbyShops(dto);}
 @Get('suppliers') findSuppliers(@Query() dto:SearchShopsDto){return this.shopsService.findSuppliers(dto);}
 @Get('me') @UseGuards(JwtAuthGuard) findMyShops(@Req() req:AuthenticatedRequest){return this.shopsService.findMyShops(req.user.id);}
 @Post() @UseGuards(JwtAuthGuard) createShop(@Req() req:AuthenticatedRequest,@Body() dto:CreateShopDto){return this.shopsService.createShop(dto,req.user.id);}
 @Get('admin/list') @UseGuards(JwtAuthGuard,RolesGuard,PermissionsGuard) @Roles(UserRole.ADMIN) @RequirePermissions('shops.read')
 findAllAdminShops(@Req() req:AuthenticatedRequest,@Query() dto:SearchShopsDto){return this.shopsService.findAllAdminShops(req.user.id,dto.page??1,dto.limit??20);}
 @Post('admin') @UseGuards(JwtAuthGuard,RolesGuard,PermissionsGuard) @Roles(UserRole.ADMIN) @RequirePermissions('shops.create')
 createAdminShop(@Body() dto:CreateShopDto,@Req() req:AuthenticatedRequest){return this.shopsService.createShop(dto,null,req.user.id);}
 @Get('admin/:id') @UseGuards(JwtAuthGuard,RolesGuard,PermissionsGuard) @Roles(UserRole.ADMIN) @RequirePermissions('shops.read')
 findAdminShopById(@Param('id',ParseUUIDPipe) id:string,@Req() req:AuthenticatedRequest){return this.shopsService.findAdminShopById(id,req.user.id);}
 @Patch('admin/:id') @UseGuards(JwtAuthGuard,RolesGuard,PermissionsGuard) @Roles(UserRole.ADMIN) @RequirePermissions('shops.update')
 updateAdminShop(@Param('id',ParseUUIDPipe) id:string,@Body() dto:UpdateShopDto,@Req() req:AuthenticatedRequest){return this.shopsService.updateShop(id,dto,req.user.id,true);}
 @Patch('admin/:id/verify') @UseGuards(JwtAuthGuard,RolesGuard,PermissionsGuard) @Roles(UserRole.ADMIN) @RequirePermissions('shops.verify')
 verifyShop(@Param('id',ParseUUIDPipe) id:string,@Body() dto:VerifyShopDto,@Req() req:AuthenticatedRequest){return this.shopsService.verifyShop(id,req.user.id,dto.status,dto.reason);}
 @Patch('admin/:id/toggle') @UseGuards(JwtAuthGuard,RolesGuard,PermissionsGuard) @Roles(UserRole.ADMIN) @RequirePermissions('shops.toggle')
 toggleShopStatus(@Param('id',ParseUUIDPipe) id:string,@Req() req:AuthenticatedRequest){return this.shopsService.toggleShopStatus(id,req.user.id);}
 @Delete('admin/:id') @UseGuards(JwtAuthGuard,RolesGuard,PermissionsGuard) @Roles(UserRole.ADMIN) @RequirePermissions('shops.delete')
 deleteShop(@Param('id',ParseUUIDPipe) id:string,@Req() req:AuthenticatedRequest){return this.shopsService.deleteShop(id,req.user.id);}
 @Patch(':id') @UseGuards(JwtAuthGuard) updateShop(@Param('id',ParseUUIDPipe) id:string,@Body() dto:UpdateShopDto,@Req() req:AuthenticatedRequest){return this.shopsService.updateShop(id,dto,req.user.id);}
 @Get(':id') findShopById(@Param('id',ParseUUIDPipe) id:string){return this.shopsService.findShopById(id);}
}
