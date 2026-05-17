import {
  AuthTokenDetails,
  PostDetails,
  PostResponse,
  SocialProvider,
} from '@gitroom/nestjs-libraries/integrations/social/social.integrations.interface';
import { makeId } from '@gitroom/nestjs-libraries/services/make.is';
import { google } from 'googleapis';
import { OAuth2Client } from 'google-auth-library/build/src/auth/oauth2client';
import dayjs from 'dayjs';
import { Integration } from '@prisma/client';
import { SocialAbstract } from '@gitroom/nestjs-libraries/integrations/social.abstract';
import { GoogleBusinessDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/google-business.dto';

const ACCOUNT_MANAGEMENT_URL =
  'https://mybusinessaccountmanagement.googleapis.com/v1';
const BUSINESS_INFORMATION_URL =
  'https://mybusinessbusinessinformation.googleapis.com/v1';
const LOCAL_POST_URL = 'https://mybusiness.googleapis.com/v4';

const clientAndGoogle = () => {
  const client = new google.auth.OAuth2({
    clientId: process.env.GMB_CLIENT_ID,
    clientSecret: process.env.GMB_CLIENT_SECRET,
    redirectUri: `${process.env.FRONTEND_URL}/integrations/social/google-business`,
  });

  const oauth2 = (newClient: OAuth2Client) =>
    google.oauth2({
      version: 'v2',
      auth: newClient,
    });

  return { client, oauth2 };
};

export class GoogleBusinessProvider
  extends SocialAbstract
  implements SocialProvider
{
  identifier = 'google-business';
  name = 'Google Business Profile';
  isBetweenSteps = true;
  editor = 'normal' as const;
  dto = GoogleBusinessDto;
  scopes = [
    'https://www.googleapis.com/auth/userinfo.profile',
    'https://www.googleapis.com/auth/userinfo.email',
    'https://www.googleapis.com/auth/business.manage',
  ];

  maxLength() {
    return 1500;
  }

  override handleErrors(body: string):
    | { type: 'refresh-token' | 'bad-body'; value: string }
    | undefined {
    if (body.includes('PERMISSION_DENIED')) {
      return {
        type: 'refresh-token',
        value:
          'We could not access this location, please re-authenticate your Google Business Profile account.',
      };
    }

    if (body.includes('Photo could not be downloaded')) {
      return {
        type: 'bad-body',
        value:
          'Google could not download the attached photo, please use a different image.',
      };
    }

    return undefined;
  }

  async generateAuthUrl() {
    const state = makeId(7);
    const { client } = clientAndGoogle();
    return {
      url: client.generateAuthUrl({
        access_type: 'offline',
        prompt: 'consent',
        state,
        redirect_uri: `${process.env.FRONTEND_URL}/integrations/social/google-business`,
        scope: this.scopes.slice(0),
      }),
      codeVerifier: makeId(11),
      state,
    };
  }

  async authenticate(params: {
    code: string;
    codeVerifier: string;
    refresh?: string;
  }) {
    const { client, oauth2 } = clientAndGoogle();
    const { tokens } = await client.getToken(params.code);
    client.setCredentials(tokens);
    const { scopes } = await client.getTokenInfo(tokens.access_token!);
    this.checkScopes(this.scopes, scopes);

    const { data } = await oauth2(client).userinfo.get();

    const expiryDate = new Date(tokens.expiry_date!);
    const expiresIn =
      Math.floor(expiryDate.getTime() / 1000) -
      Math.floor(new Date().getTime() / 1000);

    return {
      accessToken: tokens.access_token!,
      refreshToken: tokens.refresh_token!,
      expiresIn,
      id: data.id!,
      name: data.name!,
      picture: data?.picture || '',
      username: data.email || '',
    };
  }

  async refreshToken(refreshToken: string): Promise<AuthTokenDetails> {
    const { client, oauth2 } = clientAndGoogle();
    client.setCredentials({ refresh_token: refreshToken });
    const { credentials } = await client.refreshAccessToken();
    const { data } = await oauth2(client).userinfo.get();

    const expiryDate = new Date(credentials.expiry_date!);
    const expiresIn =
      Math.floor(expiryDate.getTime() / 1000) -
      Math.floor(new Date().getTime() / 1000);

    return {
      accessToken: credentials.access_token!,
      refreshToken: credentials.refresh_token || refreshToken,
      expiresIn,
      id: data.id!,
      name: data.name!,
      picture: data?.picture || '',
      username: data.email || '',
    };
  }

  async locations(accessToken: string) {
    const { accounts } = await (
      await this.fetch(
        `${ACCOUNT_MANAGEMENT_URL}/accounts?pageSize=100`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
        'list accounts'
      )
    ).json();

    const allLocations = await Promise.all(
      (accounts || []).map(async (account: { name: string }) => {
        const { locations } = await (
          await this.fetch(
            `${BUSINESS_INFORMATION_URL}/${account.name}/locations?pageSize=100&readMask=name,title,storefrontAddress`,
            {
              headers: { Authorization: `Bearer ${accessToken}` },
            },
            'list locations'
          )
        ).json();

        return (locations || []).map((location: any) => {
          const locationId = String(location.name).split('/').pop();
          const address = (
            location?.storefrontAddress?.addressLines || []
          ).join(', ');
          return {
            id: `${account.name}/locations/${locationId}`,
            page: `${account.name}/locations/${locationId}`,
            name: location.title,
            username: address,
            picture: '',
          };
        });
      })
    );

    return allLocations.flat();
  }

  async fetchLocationInformation(accessToken: string, locationPath: string) {
    const locationId = locationPath.split('/').pop();
    const data = await (
      await this.fetch(
        `${BUSINESS_INFORMATION_URL}/locations/${locationId}?readMask=name,title,storefrontAddress`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
        'fetch location'
      )
    ).json();

    return {
      id: locationPath,
      name: data.title,
      picture: '',
      username: (data?.storefrontAddress?.addressLines || []).join(', '),
    };
  }

  async reConnect(
    id: string,
    requiredId: string,
    accessToken: string
  ): Promise<AuthTokenDetails> {
    const information = await this.fetchLocationInformation(
      accessToken,
      requiredId
    );

    return {
      id: information.id,
      name: information.name,
      accessToken,
      refreshToken: accessToken,
      expiresIn: dayjs().add(1, 'hour').unix() - dayjs().unix(),
      picture: information.picture,
      username: information.username,
    };
  }

  private static toDate(value: string) {
    const date = dayjs(value);
    return { year: date.year(), month: date.month() + 1, day: date.date() };
  }

  private static toTime(value: string) {
    const date = dayjs(value);
    return { hours: date.hour(), minutes: date.minute() };
  }

  async post(
    id: string,
    accessToken: string,
    postDetails: PostDetails<GoogleBusinessDto>[],
    integration: Integration
  ): Promise<PostResponse[]> {
    const [firstPost] = postDetails;
    const settings = firstPost.settings || ({} as GoogleBusinessDto);
    const topicType = settings.type || 'STANDARD';

    const body: any = {
      languageCode: 'en-US',
      summary: firstPost.message,
      topicType,
    };

    if (firstPost?.media?.length) {
      body.media = firstPost.media.map((media) => ({
        mediaFormat: 'PHOTO',
        sourceUrl: media.path,
      }));
    }

    if (
      topicType !== 'OFFER' &&
      settings.callToActionType &&
      settings.callToActionType !== 'NONE'
    ) {
      body.callToAction = {
        actionType: settings.callToActionType,
        ...(settings.callToActionType !== 'CALL' && settings.callToActionUrl
          ? { url: settings.callToActionUrl }
          : {}),
      };
    }

    if (topicType === 'EVENT' || topicType === 'OFFER') {
      body.event = {
        title: settings.title,
        schedule: {
          ...(settings.startDate
            ? {
                startDate: GoogleBusinessProvider.toDate(settings.startDate),
                startTime: GoogleBusinessProvider.toTime(settings.startDate),
              }
            : {}),
          ...(settings.endDate
            ? {
                endDate: GoogleBusinessProvider.toDate(settings.endDate),
                endTime: GoogleBusinessProvider.toTime(settings.endDate),
              }
            : {}),
        },
      };
    }

    if (topicType === 'OFFER') {
      body.offer = {
        ...(settings.couponCode ? { couponCode: settings.couponCode } : {}),
        ...(settings.redeemOnlineUrl
          ? { redeemOnlineUrl: settings.redeemOnlineUrl }
          : {}),
        ...(settings.termsConditions
          ? { termsConditions: settings.termsConditions }
          : {}),
      };
    }

    const post = await (
      await this.fetch(
        `${LOCAL_POST_URL}/${integration.internalId}/localPosts`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        },
        'create local post'
      )
    ).json();

    return [
      {
        id: firstPost.id,
        postId: post.name,
        releaseURL: post.searchUrl || '',
        status: 'success',
      },
    ];
  }
}
