type DiaryDraftStatusProps = {
  storageError: string;
  pending: boolean;
  cloudStatus: string;
};

/** Display draft durability and cloud synchronization without owning persistence state. */
export function DiaryDraftStatus({ storageError, pending, cloudStatus }: DiaryDraftStatusProps) {
  return (
    <>
      <p
        role="status"
        className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs text-muted-foreground"
      >
        <span
          aria-hidden="true"
          className={`size-2 rounded-full ${storageError ? 'bg-destructive' : pending ? 'bg-muted-foreground' : 'bg-primary'}`}
        />
        {storageError
          ? 'Rascunho não persistido'
          : pending
            ? 'Alterações pendentes de salvamento…'
            : 'Rascunho disponível offline'}
      </p>
      {cloudStatus && (
        <p role="status" className="text-xs text-muted-foreground">
          {cloudStatus}
        </p>
      )}
    </>
  );
}
