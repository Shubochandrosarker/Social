'use client';

import { FC, useCallback, useMemo, useState } from 'react';
import useSWR from 'swr';
import clsx from 'clsx';
import { Button } from '@gitroom/react/form/button';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { useCustomProviderFunction } from '@gitroom/frontend/components/launches/helpers/use.custom.provider.function';
import { useIntegration } from '@gitroom/frontend/components/launches/helpers/use.integration';

export const GoogleBusinessContinue: FC<{
  closeModal: () => void;
  existingId: string[];
}> = (props) => {
  const { closeModal, existingId } = props;
  const t = useT();

  const call = useCustomProviderFunction();
  const { integration } = useIntegration();
  const [page, setSelectedPage] = useState<null | {
    id: string;
    page: string;
  }>(null);
  const fetch = useFetch();
  const loadPages = useCallback(async () => {
    try {
      return await call.get('locations');
    } catch (e) {
      closeModal();
    }
  }, []);
  const setPage = useCallback(
    (param: { id: string; page: string }) => () => {
      setSelectedPage(param);
    },
    []
  );
  const { data, isLoading } = useSWR('load-locations', loadPages, {
    refreshWhenHidden: false,
    refreshWhenOffline: false,
    revalidateOnFocus: false,
    revalidateIfStale: false,
    revalidateOnMount: true,
    revalidateOnReconnect: false,
    refreshInterval: 0,
  });
  const saveGoogleBusiness = useCallback(async () => {
    await fetch(`/integrations/google-business/${integration?.id}`, {
      method: 'POST',
      body: JSON.stringify(page),
    });
    closeModal();
  }, [integration, page]);
  const filteredData = useMemo(() => {
    return (
      data?.filter((p: { id: string }) => !existingId.includes(p.id)) || []
    );
  }, [data]);
  if (!isLoading && !data?.length) {
    return (
      <div className="text-center flex justify-center items-center text-[18px] leading-[50px] h-[300px]">
        {t(
          'we_couldn_t_find_any_google_business_locations',
          "We couldn't find any locations on your Google Business Profile."
        )}
        <br />
        {t(
          'please_close_this_dialog_and_make_sure_you_have_a_verified_location',
          'Please close this dialog and make sure you have a verified business location.'
        )}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-[20px]">
      <div>{t('select_business_location', 'Select Business Location:')}</div>
      <div className="grid grid-cols-3 justify-items-center select-none cursor-pointer">
        {filteredData?.map(
          (p: { id: string; page: string; username: string; name: string }) => (
            <div
              key={p.id}
              className={clsx(
                'flex flex-col w-full text-center gap-[10px] border border-input p-[10px] hover:bg-seventh',
                page?.id === p.id && 'bg-seventh'
              )}
              onClick={setPage(p)}
            >
              <div className="font-[600]">{p.name}</div>
              {p.username ? (
                <div className="text-[12px]">{p.username}</div>
              ) : null}
            </div>
          )
        )}
      </div>
      <div>
        <Button disabled={!page} onClick={saveGoogleBusiness}>
          {t('save', 'Save')}
        </Button>
      </div>
    </div>
  );
};
