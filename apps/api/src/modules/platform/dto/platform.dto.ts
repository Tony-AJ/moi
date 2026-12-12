import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';

/** base64 of a 1 MB image, plus the data URL prefix. */
const QR_DATA_URL_MAX = 1_450_000;

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value;

/**
 * One organizer, one workspace, one event, created together. The organizer
 * becomes the workspace owner and receives a one-time password.
 */
export class ProvisionOrganizerDto {
  @IsString()
  @Transform(trim)
  @Length(2, 120)
  organizerName!: string;

  @IsEmail({}, { message: 'Enter a valid email address for the organizer' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  organizerEmail!: string;

  @IsOptional()
  @IsString()
  @Transform(trim)
  @Matches(/^[0-9+\-\s()]{6,20}$/, { message: 'Phone number looks invalid' })
  organizerPhone?: string;

  /** Defaults to the host name, then the organizer's name. */
  @IsOptional()
  @IsString()
  @Transform(trim)
  @Length(3, 120)
  workspaceName?: string;

  @IsString()
  @Transform(trim)
  @Length(3, 160)
  eventName!: string;

  @IsDateString()
  eventDate!: string;

  @IsOptional()
  @IsString()
  @Transform(trim)
  @Length(0, 120)
  hostName?: string;

  @IsOptional()
  @IsString()
  @Transform(trim)
  @Length(0, 240)
  venue?: string;

  /** The organizer's UPI account. Guests pay straight into it. */
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Matches(/^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/, { message: 'Enter a valid UPI ID' })
  upiId!: string;

  @IsString()
  @Transform(trim)
  @Length(2, 120)
  payeeName!: string;

  /**
   * The organizer's own UPI QR code (PNG/JPEG/WebP data URL), shown to
   * guests beside the pay link.
   */
  @IsOptional()
  @IsString()
  @MaxLength(QR_DATA_URL_MAX, { message: 'The QR code image must be under 1 MB' })
  qrImage?: string;

  /** Organizer's password, chosen by the super admin. Left out: generated. */
  @IsOptional()
  @IsString()
  @Length(10, 128, { message: 'Password must be at least 10 characters' })
  password?: string;
}

/** Another event for an organizer who already has a workspace. */
export class AddWorkspaceEventDto {
  @IsString()
  @Transform(trim)
  @Length(3, 160)
  eventName!: string;

  @IsDateString()
  eventDate!: string;

  @IsOptional()
  @IsString()
  @Transform(trim)
  @Length(0, 120)
  hostName?: string;

  @IsOptional()
  @IsString()
  @Transform(trim)
  @Length(0, 240)
  venue?: string;

  /**
   * Optional: leave out to reuse the organizer's existing confirmed UPI
   * account, give one to collect this event into a different account.
   */
  @IsOptional()
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Matches(/^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/, { message: 'Enter a valid UPI ID' })
  upiId?: string;

  @ValidateIf((dto: AddWorkspaceEventDto) => Boolean(dto.upiId))
  @IsString()
  @Transform(trim)
  @Length(2, 120)
  payeeName?: string;

  /**
   * QR code for the account this event collects into: the new UPI id when
   * one is given, otherwise the organizer's existing account.
   */
  @IsOptional()
  @IsString()
  @MaxLength(QR_DATA_URL_MAX, { message: 'The QR code image must be under 1 MB' })
  qrImage?: string;
}

/** Replaces (or, with null, removes) a payment account's QR code. */
export class SetPayeeQrDto {
  @ValidateIf((dto: SetPayeeQrDto) => dto.qrImage !== null)
  @IsString()
  @MaxLength(QR_DATA_URL_MAX, { message: 'The QR code image must be under 1 MB' })
  qrImage!: string | null;
}

export class UpdatePlatformUserDto {
  @IsBoolean()
  isActive!: boolean;
}

export class UpdateWorkspaceStatusDto {
  @IsIn(['ACTIVE', 'SUSPENDED'])
  status!: 'ACTIVE' | 'SUSPENDED';

  /** Required when suspending, so the organizer can be told why. */
  @ValidateIf((dto: UpdateWorkspaceStatusDto) => dto.status === 'SUSPENDED')
  @IsString()
  @Transform(trim)
  @Length(3, 280, { message: 'Give a short reason for the suspension' })
  reason?: string;
}

/** Optional: leave out to have a password generated. */
export class SetPasswordDto {
  @IsOptional()
  @IsString()
  @Length(10, 128, { message: 'Password must be at least 10 characters' })
  password?: string;
}
