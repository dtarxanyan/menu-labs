import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CategorySheet } from '@/editing/category-sheet';
import { DishSheet } from '@/editing/dish-sheet';
import { uploadFile } from '@/editing/upload-file';
import { WithApiClient } from '../../support/fake-browser-api';
import {
  failed,
  fakeApiClient,
  succeeded,
} from '../../support/fake-api-client';
import { renderWithTexts } from '../../support/render-with-texts';
import { staffMenu } from '../../support/staff-menu';

vi.mock('@/editing/go-to-address', () => ({ goToAddress: vi.fn() }));
vi.mock('@/editing/upload-file', () => ({ uploadFile: vi.fn() }));

const [breakfast] = staffMenu().categories;
const [omelette] = breakfast.dishes;
const uploadAddress = 'https://upload.imagedelivery.net/one-time';

beforeEach(() => {
  // jsdom has no memory addresses for files; the chosen photo shows from one.
  URL.createObjectURL = vi.fn(() => 'blob:chosen-photo');
  URL.revokeObjectURL = vi.fn();
  vi.mocked(uploadFile).mockReset().mockResolvedValue(true);
});

function fakeApi() {
  const fake = fakeApiClient();
  fake.staff.dishes.getTexts.mockResolvedValue(
    succeeded({ texts: { hy: { name: 'Ձվածեղ', description: null } } }),
  );
  fake.staff.categories.getTexts.mockResolvedValue(
    succeeded({ texts: { hy: { name: 'Նախաճաշ', description: null } } }),
  );
  fake.staff.images.create.mockResolvedValue(
    succeeded({ id: 'image-1', uploadAddress }),
  );
  fake.staff.dishes.setImage.mockResolvedValue(succeeded(undefined));
  fake.staff.categories.setImage.mockResolvedValue(succeeded(undefined));
  return fake;
}

function renderDishSheet() {
  const fake = fakeApi();
  const onSaved = vi.fn();
  renderWithTexts(
    <WithApiClient apiClient={fake.apiClient}>
      <DishSheet
        target={{ mode: 'edit', dish: omelette }}
        restaurantLanguage="hy"
        photoProportion={{ width: 16, height: 10 }}
        currencySign="֏"
        onClose={vi.fn()}
        onSaved={onSaved}
      />
    </WithApiClient>,
    'en',
  );
  return { fake, onSaved };
}

const photoOf = (name: string, type: string, bytes = 1024) => {
  const file = new File(['photo'], name, { type });
  Object.defineProperty(file, 'size', { value: bytes });
  return file;
};

async function namesRead() {
  await waitFor(() =>
    expect(screen.getByRole('textbox', { name: 'Name' })).not.toHaveValue(''),
  );
}

describe('a sheet’s photo', () => {
  // The browser's own filter would hide a GIF; a person can still pick one.
  const user = () => userEvent.setup({ applyAccept: false });

  it.each([
    ['a GIF', photoOf('dance.gif', 'image/gif'), 'This format does not fit'],
    [
      'a file over 10 MB',
      photoOf('huge.jpg', 'image/jpeg', 10 * 1024 * 1024 + 1),
      'The file is over 10 MB',
    ],
  ])('refuses %s with an error, sending nothing', async (_, file, error) => {
    const { fake } = renderDishSheet();
    await namesRead();

    await user().upload(screen.getByLabelText('Replace'), file);

    expect(screen.getByRole('alert')).toHaveTextContent(error);
    expect(fake.staff.images.create).not.toHaveBeenCalled();
    expect(uploadFile).not.toHaveBeenCalled();
  });

  // AC5 — a JPEG: an upload address, the upload, attached on "Save"
  it('uploads a JPEG straight to its address, and attaches it on "Save"', async () => {
    const { fake, onSaved } = renderDishSheet();
    const jpeg = photoOf('omelette.jpg', 'image/jpeg');
    await namesRead();

    await user().upload(screen.getByLabelText('Replace'), jpeg);

    await waitFor(() =>
      expect(uploadFile).toHaveBeenCalledWith(
        uploadAddress,
        jpeg,
        expect.any(Function),
      ),
    );
    expect(fake.staff.dishes.setImage).not.toHaveBeenCalled();
    await user().click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(fake.staff.dishes.setImage).toHaveBeenCalledWith('omelette', {
      imageId: 'image-1',
    });
  });

  it('keeps "Save" waiting while the photo uploads, its progress shown', async () => {
    let finishUpload: (uploaded: boolean) => void = () => undefined;
    vi.mocked(uploadFile).mockImplementation(
      (_address, _file, onProgress) =>
        new Promise((resolve) => {
          onProgress(40);
          finishUpload = resolve;
        }),
    );
    renderDishSheet();
    await namesRead();

    await user().upload(
      screen.getByLabelText('Replace'),
      photoOf('omelette.jpg', 'image/jpeg'),
    );

    expect(await screen.findByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '40',
    );
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    finishUpload(true);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled(),
    );
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('attaches the last photo chosen, though an earlier one finishes after it', async () => {
    const finishUploads: ((uploaded: boolean) => void)[] = [];
    vi.mocked(uploadFile).mockImplementation(
      () => new Promise((resolve) => finishUploads.push(resolve)),
    );
    const { fake, onSaved } = renderDishSheet();
    fake.staff.images.create
      .mockResolvedValueOnce(succeeded({ id: 'first', uploadAddress }))
      .mockResolvedValueOnce(succeeded({ id: 'second', uploadAddress }));
    await namesRead();

    await user().upload(
      screen.getByLabelText('Replace'),
      photoOf('first.jpg', 'image/jpeg'),
    );
    await user().upload(
      screen.getByLabelText('Replace'),
      photoOf('second.jpg', 'image/jpeg'),
    );
    await waitFor(() => expect(finishUploads).toHaveLength(2));
    finishUploads[1](true);
    finishUploads[0](true);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled(),
    );
    await user().click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(fake.staff.dishes.setImage).toHaveBeenCalledWith('omelette', {
      imageId: 'second',
    });
  });

  it('says when the upload failed, and attaches nothing', async () => {
    vi.mocked(uploadFile).mockResolvedValue(false);
    const { fake, onSaved } = renderDishSheet();
    await namesRead();

    await user().upload(
      screen.getByLabelText('Replace'),
      photoOf('omelette.jpg', 'image/jpeg'),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The photo did not upload',
    );
    await user().click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(fake.staff.dishes.setImage).not.toHaveBeenCalled();
  });

  it('shows the API’s refusal to attach under the photo', async () => {
    const { fake, onSaved } = renderDishSheet();
    fake.staff.dishes.setImage.mockResolvedValue({
      ...failed(400),
      fields: { imageId: ['imageNotUploaded'] },
    });
    await namesRead();

    await user().upload(
      screen.getByLabelText('Replace'),
      photoOf('omelette.jpg', 'image/jpeg'),
    );
    await waitFor(() => expect(uploadFile).toHaveBeenCalled());
    await user().click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The photo did not upload',
    );
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('attaches a category’s photo to the category', async () => {
    const fake = fakeApi();
    const onSaved = vi.fn();
    renderWithTexts(
      <WithApiClient apiClient={fake.apiClient}>
        <CategorySheet
          target={{ mode: 'edit', category: breakfast }}
          menuId="main"
          restaurantLanguage="hy"
          photoProportion={{ width: 16, height: 10 }}
          allowed={new Set()}
          onClose={vi.fn()}
          onSaved={onSaved}
        />
      </WithApiClient>,
      'en',
    );
    await namesRead();

    await user().upload(
      screen.getByLabelText('Replace'),
      photoOf('breakfast.png', 'image/png'),
    );
    await waitFor(() => expect(uploadFile).toHaveBeenCalled());
    await user().click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(fake.staff.categories.setImage).toHaveBeenCalledWith('breakfast', {
      imageId: 'image-1',
    });
  });
});
