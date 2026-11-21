'use client';

import type { ApiClient, ApiResult } from '@menu-labs/shared/api';
import { PhotoField } from '@menu-labs/shared/ui/editing/photo-field';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useApiClient } from '@/api/api-client-context';
import { maximumPhotoBytes, photoTypes } from '@/forms/field-rules';
import { callOrSignIn } from './call-or-sign-in';
import { uploadFile } from './upload-file';

type PhotoError = 'wrongType' | 'tooLarge' | 'uploadFailed';

/** The file's type — a HEIC file some systems hand over with none, so its name tells. */
function photoTypeOf(file: File): string {
  return file.type === '' && /\.heic$/i.test(file.name)
    ? 'image/heic'
    : file.type;
}

/**
 * A sheet's new photo: chosen, checked in the browser, uploaded straight to the image
 * service with its progress — then attached to the dish or category on "Save"
 * (SPEC-0002, FR12; ADR-0024).
 */
export function useSheetPhoto() {
  const getApiClient = useApiClient();
  const [preview, setPreview] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [imageId, setImageId] = useState<string | null>(null);
  const [error, setError] = useState<PhotoError | null>(null);
  // Which choice is the last: a file chosen while another uploads replaces it, and the
  // earlier one's answer, coming later, must not attach a photo the sheet no longer shows.
  const lastChoice = useRef(0);

  // The chosen file is shown from memory until the page shows the stored one.
  useEffect(
    () => () => void (preview && URL.revokeObjectURL(preview)),
    [preview],
  );

  const choose = useCallback(
    async (file: File) => {
      const choice = ++lastChoice.current;
      setError(null);
      if (!photoTypes.includes(photoTypeOf(file))) {
        setError('wrongType');
        return;
      }
      if (file.size > maximumPhotoBytes) {
        setError('tooLarge');
        return;
      }
      setImageId(null);
      setPreview(URL.createObjectURL(file));
      setProgress(0);
      const created = await callOrSignIn(getApiClient(), (api) =>
        api.staff.images.create(),
      );
      const uploaded =
        created.outcome === 'success' &&
        (await uploadFile(created.data.uploadAddress, file, (percent) => {
          if (choice === lastChoice.current) {
            setProgress(percent);
          }
        }));
      if (choice !== lastChoice.current) {
        return;
      }
      setProgress(null);
      if (created.outcome === 'success' && uploaded) {
        setImageId(created.data.id);
      } else if (!(created.outcome === 'error' && created.statusCode === 401)) {
        setPreview(null);
        setError('uploadFailed');
      }
    },
    [getApiClient],
  );

  /**
   * The uploaded photo attached to its record on "Save"; true with nothing to attach.
   * A refusal — the upload not complete — is shown under the photo.
   */
  const attach = useCallback(
    async (
      call: (api: ApiClient, imageId: string) => Promise<ApiResult<undefined>>,
    ): Promise<boolean> => {
      if (imageId === null) {
        return true;
      }
      const result = await callOrSignIn(getApiClient(), (api) =>
        call(api, imageId),
      );
      if (result.outcome === 'success') {
        return true;
      }
      if (!(result.outcome === 'error' && result.statusCode === 401)) {
        setError('uploadFailed');
      }
      return false;
    },
    [getApiClient, imageId],
  );

  return {
    preview,
    progress,
    error,
    uploading: progress !== null,
    choose,
    attach,
  };
}

/** The photo field of a sheet, with its texts in the page's language. */
export function SheetPhotoField({
  photo,
  storedAddress,
  aspectRatio,
}: {
  photo: ReturnType<typeof useSheetPhoto>;
  /** The photo stored now, at the card's size; null with none. */
  storedAddress: string | null;
  aspectRatio: string;
}) {
  const translate = useTranslations('editing.photo');
  return (
    <PhotoField
      label={translate('label')}
      imageAddress={photo.preview ?? storedAddress}
      aspectRatio={aspectRatio}
      texts={{
        choose: translate('choose'),
        replace: translate('replace'),
        none: translate('none'),
      }}
      accept={photoTypes.join(',')}
      progress={photo.progress}
      hint={translate('hint')}
      error={photo.error ? translate(photo.error) : undefined}
      onFileChosen={(file) => void photo.choose(file)}
    />
  );
}
