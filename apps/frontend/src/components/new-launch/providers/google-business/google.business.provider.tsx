'use client';

import { FC } from 'react';
import {
  PostComment,
  withProvider,
} from '@gitroom/frontend/components/new-launch/providers/high.order.provider';
import { GoogleBusinessDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/google-business.dto';
import { useSettings } from '@gitroom/frontend/components/launches/helpers/use.values';
import { Input } from '@gitroom/react/form/input';
import { Select } from '@gitroom/react/form/select';

const postTypes = [
  { label: 'Standard update', value: 'STANDARD' },
  { label: 'Event', value: 'EVENT' },
  { label: 'Offer', value: 'OFFER' },
];

const callToActions = [
  { label: 'None', value: 'NONE' },
  { label: 'Learn more', value: 'LEARN_MORE' },
  { label: 'Book', value: 'BOOK' },
  { label: 'Order online', value: 'ORDER' },
  { label: 'Buy', value: 'SHOP' },
  { label: 'Sign up', value: 'SIGN_UP' },
  { label: 'Call now', value: 'CALL' },
];

const GoogleBusinessSettings: FC = () => {
  const { register, watch } = useSettings();
  const type = watch('type');
  const callToActionType = watch('callToActionType');
  const isEventOrOffer = type === 'EVENT' || type === 'OFFER';

  return (
    <div className="flex flex-col">
      <Select label="Post type" {...register('type', { value: 'STANDARD' })}>
        {postTypes.map((t) => (
          <option key={t.value} value={t.value}>
            {t.label}
          </option>
        ))}
      </Select>

      {isEventOrOffer && (
        <>
          <Input label="Title" {...register('title')} />
          <Input
            label="Start date"
            type="datetime-local"
            {...register('startDate')}
          />
          <Input
            label="End date"
            type="datetime-local"
            {...register('endDate')}
          />
        </>
      )}

      {type === 'OFFER' && (
        <>
          <Input label="Coupon code (optional)" {...register('couponCode')} />
          <Input
            label="Redeem online URL (optional)"
            {...register('redeemOnlineUrl')}
          />
          <Input
            label="Terms and conditions (optional)"
            {...register('termsConditions')}
          />
        </>
      )}

      {type !== 'OFFER' && (
        <>
          <Select
            label="Call to action"
            {...register('callToActionType', { value: 'NONE' })}
          >
            {callToActions.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </Select>
          {callToActionType &&
            !['NONE', 'CALL'].includes(callToActionType) && (
              <Input
                label="Call to action URL"
                {...register('callToActionUrl')}
              />
            )}
        </>
      )}
    </div>
  );
};

export default withProvider({
  postComment: PostComment.POST,
  minimumCharacters: [],
  SettingsComponent: GoogleBusinessSettings,
  CustomPreviewComponent: undefined,
  dto: GoogleBusinessDto,
  checkValidity: undefined,
  maximumCharacters: 1500,
});
