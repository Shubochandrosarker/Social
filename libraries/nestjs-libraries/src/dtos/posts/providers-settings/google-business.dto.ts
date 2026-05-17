import { IsIn, IsOptional, IsString, ValidateIf } from 'class-validator';

export class GoogleBusinessDto {
  @IsIn(['STANDARD', 'EVENT', 'OFFER'])
  type: string;

  @IsOptional()
  @IsIn(['NONE', 'BOOK', 'ORDER', 'SHOP', 'LEARN_MORE', 'SIGN_UP', 'CALL'])
  callToActionType?: string;

  @ValidateIf(
    (o) =>
      !!o.callToActionUrl ||
      (o.callToActionType &&
        !['NONE', 'CALL'].includes(o.callToActionType))
  )
  @IsString()
  callToActionUrl?: string;

  @ValidateIf((o) => o.type === 'EVENT' || o.type === 'OFFER')
  @IsString()
  title?: string;

  @ValidateIf((o) => o.type === 'EVENT' || o.type === 'OFFER')
  @IsString()
  startDate?: string;

  @ValidateIf((o) => o.type === 'EVENT' || o.type === 'OFFER')
  @IsString()
  endDate?: string;

  @IsOptional()
  @IsString()
  couponCode?: string;

  @IsOptional()
  @IsString()
  redeemOnlineUrl?: string;

  @IsOptional()
  @IsString()
  termsConditions?: string;
}
