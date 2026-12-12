// Keep the draft and success message unchanged until the server confirms the write.
export async function confirmedWrite(write: () => Promise<void>, confirmed: () => void, failed: (error: unknown) => void) {
  try {
    await write();
    confirmed();
  } catch (error) {
    failed(error);
  }
}
