import { useNavigate, useParams } from "react-router-dom";
import { AddDrive } from "./addDrive";
import { useGetDriveQuery } from "../redux/api";
import { ErrorState, LoadingState } from "./feedback/DataStates";
import { getErrorMessage } from "./feedback/errorMessage";

export function EditDrive() {
  const navigate = useNavigate();
  const { driveId = "" } = useParams();
  const { data: drive, error, isFetching, refetch } = useGetDriveQuery(driveId, {
    refetchOnMountOrArgChange: true,
  });

  if (isFetching) {
    return <LoadingState label="Loading drive details..." />;
  }

  if (error || !drive) {
    return (
      <ErrorState
        title="Couldn't load this campus drive"
        message={getErrorMessage(
          error,
          "The drive may have been removed, or the server couldn't be reached. Try again in a moment.",
        )}
        onRetry={() => void refetch()}
        secondaryAction={{
          label: "Back to Campus Drives",
          onClick: () => navigate("/campusdrive"),
        }}
      />
    );
  }

  return <AddDrive key={driveId} drive={drive} />;
}
