// Helpers shared by the Bulk Update sheet readers.

/** Error thrown by a sheet reader, with a message to show as is. */
export class SheetError extends Error {}

/** Lowercase letters and digits only, for matching column titles and labels loosely. */
export const squash = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
