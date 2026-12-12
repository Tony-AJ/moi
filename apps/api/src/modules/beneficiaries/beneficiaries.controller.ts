import {
  Body,
  Controller,
  Get,
  Header,
  Ip,
  Param,
  Patch,
  Post,
  Query,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { BeneficiariesService } from './beneficiaries.service';
import {
  CreateBeneficiaryDto,
  SelectBeneficiaryDto,
  SetBeneficiaryQrDto,
} from './dto/beneficiary.dto';
import { AdminAuthGuard } from '../../common/guards/admin-auth.guard';
import { CurrentAdmin, type AdminPrincipal } from '../../common/decorators/current-admin.decorator';
import { WorkspaceAccessService } from '../workspaces/workspace-access.service';
import { PlatformAdminOnly } from '../../common/decorators/platform-admin.decorator';

@Controller('admin/beneficiaries')
@UseGuards(AdminAuthGuard)
export class BeneficiariesController {
  constructor(
    private readonly beneficiaries: BeneficiariesService,
    private readonly access: WorkspaceAccessService,
  ) {}

  @Get()
  async list(@CurrentAdmin() admin: AdminPrincipal, @Query('workspaceId') workspaceId?: string) {
    const scope = await this.access.resolveScope(admin, workspaceId);
    return this.beneficiaries.list(scope);
  }

  /** UPI accounts are set by the super admin, not by organizers. */
  @Post()
  @PlatformAdminOnly()
  async create(
    @Body() dto: CreateBeneficiaryDto,
    @CurrentAdmin() admin: AdminPrincipal,
    @Ip() ip: string,
  ) {
    const scope = await this.access.resolveScope(admin, dto.workspaceId);
    return this.beneficiaries.create(dto, scope, admin.id, ip);
  }

  @Post(':id/confirm')
  @PlatformAdminOnly()
  async confirm(
    @Param('id') id: string,
    @CurrentAdmin() admin: AdminPrincipal,
    @Ip() ip: string,
  ) {
    const scope = await this.access.assertAccountAccess(admin, id);
    return this.beneficiaries.confirm(id, scope, admin.id, ip);
  }

  /**
   * The organizer's own UPI QR code for this account, shown to guests.
   * Organizers may set it themselves; the UPI id stays super-admin only.
   */
  @Patch(':id/qr')
  async setQr(
    @Param('id') id: string,
    @Body() dto: SetBeneficiaryQrDto,
    @CurrentAdmin() admin: AdminPrincipal,
    @Ip() ip: string,
  ) {
    const scope = await this.access.assertAccountAccess(admin, id);
    return this.beneficiaries.setQr(id, dto, scope, admin.id, ip);
  }

  @Get(':id/qr')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async getQr(@Param('id') id: string, @CurrentAdmin() admin: AdminPrincipal) {
    const scope = await this.access.assertAccountAccess(admin, id);
    const qr = await this.beneficiaries.getQr(id, scope);
    return new StreamableFile(qr.bytes, { type: qr.mime, length: qr.bytes.length });
  }

  /** Points an event at one of the workspace's confirmed accounts. */
  @Post('events/:eventId/select')
  @PlatformAdminOnly()
  async select(
    @Param('eventId') eventId: string,
    @Body() dto: SelectBeneficiaryDto,
    @CurrentAdmin() admin: AdminPrincipal,
    @Ip() ip: string,
  ) {
    const scope = await this.access.assertEventAccess(admin, eventId);
    return this.beneficiaries.selectForEvent(eventId, dto, scope, admin.id, ip);
  }

  @Get('events/:eventId/history')
  async history(@Param('eventId') eventId: string, @CurrentAdmin() admin: AdminPrincipal) {
    const scope = await this.access.assertEventAccess(admin, eventId);
    return this.beneficiaries.history(eventId, scope);
  }
}
