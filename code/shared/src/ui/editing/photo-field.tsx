import { Camera } from 'lucide-react';
import { useId, type ChangeEvent } from 'react';

/**
 * A photo in the edit sheet: the current one or none, a button to choose a file, the
 * upload's progress. It only presents: the app checks the file, uploads it and keeps the
 * result (ML-0019 planning).
 */
export function PhotoField({
  label,
  imageAddress,
  aspectRatio,
  texts,
  accept,
  progress,
  hint,
  error,
  onFileChosen,
}: {
  label: string;
  imageAddress: string | null;
  /** The frame's shape: the kind's proportion, "16 / 10". */
  aspectRatio: string;
  texts: { choose: string; replace: string; none: string };
  /** The file types offered: "image/jpeg,image/png,…". */
  accept: string;
  /** 0–100 while uploading, else null. */
  progress: number | null;
  hint?: string;
  error?: string;
  onFileChosen: (file: File) => void;
}) {
  const inputId = useId();
  const chooseFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // The same file may be chosen again after an error.
    event.target.value = '';
    if (file) {
      onFileChosen(file);
    }
  };
  return (
    <div className="grid gap-1.5">
      <span className="text-sm font-semibold">{label}</span>
      <div
        className="relative grid place-items-center overflow-hidden rounded-xl bg-muted"
        style={{ aspectRatio }}
      >
        {imageAddress ? (
          <img
            src={imageAddress}
            alt=""
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          <span className="grid justify-items-center gap-1.5 text-sm text-muted-foreground">
            <Camera aria-hidden="true" className="size-5" />
            {texts.none}
          </span>
        )}
        <label
          htmlFor={inputId}
          className="absolute right-2.5 bottom-2.5 inline-flex cursor-pointer items-center gap-1.5 rounded-full border bg-background/80 px-3 py-2 text-[13px] font-semibold backdrop-blur-md"
        >
          <Camera aria-hidden="true" className="size-4" />
          {imageAddress ? texts.replace : texts.choose}
        </label>
        <input
          id={inputId}
          type="file"
          accept={accept}
          className="sr-only"
          onChange={chooseFile}
        />
        {progress !== null && (
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            className="absolute bottom-0 left-0 h-1 bg-primary transition-[width]"
            style={{ width: `${progress}%` }}
          />
        )}
      </div>
      {hint && (
        <span className="text-[13px] text-muted-foreground">{hint}</span>
      )}
      {error && (
        <span role="alert" className="text-[13px] font-medium text-destructive">
          {error}
        </span>
      )}
    </div>
  );
}
