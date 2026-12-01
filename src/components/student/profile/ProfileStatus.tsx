import { ErrorState, LoadingState } from "../../feedback/DataStates";

export function ProfileLoading({ label = "Loading your profile..." }: { label?: string }) {
  return <LoadingState label={label} />;
}

export function ProfileLoadError({
  message,
  onRetry,
  retrying,
}: {
  message: string;
  onRetry: () => void;
  retrying?: boolean;
}) {
  return (
    <ErrorState
      message={message || "Unable to load your profile. Check your connection and try again."}
      onRetry={onRetry}
      retrying={retrying}
    />
  );
}
