import { Body, Controller, Get, Header, Ip, Param, Post, StreamableFile } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { throttleConfig } from '../../common/throttle.config';
import { EntriesService } from './entries.service';
import { CreateEntryDto } from './dto/create-entry.dto';
import { SubmitReferenceDto } from './dto/submit-reference.dto';

/**
 * Public, unauthenticated guest endpoints. An entry is addressed by its opaque
 * accessToken, never by its database id.
 */
@Controller()
export class EntriesController {
  constructor(private readonly entries: EntriesService) {}

  @Post('events/:slug/entries')
  @Throttle({
    default: { limit: throttleConfig.guestWriteLimit, ttl: throttleConfig.globalTtlMs },
  })
  create(@Param('slug') slug: string, @Body() dto: CreateEntryDto, @Ip() ip: string) {
    return this.entries.createEntry(slug, dto, ip);
  }

  @Get('entries/:token/status')
  @Throttle({
    default: { limit: throttleConfig.guestReadLimit, ttl: throttleConfig.globalTtlMs },
  })
  status(@Param('token') token: string) {
    return this.entries.getStatus(token);
  }

  /** The organizer's own UPI QR code, as an image, for the guest to scan. */
  @Get('entries/:token/payee-qr')
  @Throttle({
    default: { limit: throttleConfig.guestReadLimit, ttl: throttleConfig.globalTtlMs },
  })
  @Header('Cache-Control', 'private, max-age=86400')
  @Header('X-Content-Type-Options', 'nosniff')
  async payeeQr(@Param('token') token: string) {
    const qr = await this.entries.getPayeeQr(token);
    return new StreamableFile(qr.bytes, {
      type: qr.mime,
      disposition: 'inline; filename="upi-qr"',
      length: qr.bytes.length,
    });
  }

  @Post('entries/:token/payment-reference')
  @Throttle({
    default: { limit: throttleConfig.guestWriteLimit, ttl: throttleConfig.globalTtlMs },
  })
  submitReference(
    @Param('token') token: string,
    @Body() dto: SubmitReferenceDto,
    @Ip() ip: string,
  ) {
    return this.entries.submitReference(token, dto, ip);
  }
}
