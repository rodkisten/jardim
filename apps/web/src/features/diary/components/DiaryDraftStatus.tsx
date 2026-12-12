type DiaryDraftStatusProps = {
  storageError: string;
  pending: boolean;
  cloudStatus: string;
};

/** Display draft durability and cloud synchronization without owning persistence state. */
export function DiaryDraftStatus({
  storageError,
  pending,
  cloudStatus,
}: DiaryDraftStatusProps) {
  return (
    <>
      <p
        role="status"
        className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground"
      >
        <span
          aria-hidden="true"
          className={`size-2 rounded-full ${storageError ? "bg-destructive" : pending ? "bg-muted-foreground" : "bg-primary"}`}
        />
        {storageError
          ? "Rascunho não persistido"
          : pending
            ? "Alterações pendentes de salvamento…"
            : "Rascunho disponível offline"}
        {cloudStatus && <span className="basis-full pl-4">{cloudStatus}</span>}
      </p>
    </>
  );
}
