/** Logs the database detail on the server and shows the user a safe message. */
export function dbError(error: unknown) {
  console.error(error);
  return new Error("Something went wrong. Check your entry and try again.");
}
