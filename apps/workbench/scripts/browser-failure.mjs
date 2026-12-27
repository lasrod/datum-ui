// Expose failures on the Actions check itself, even when the full browser log is unavailable.
export function annotateFailure(message) {
  if (process.env.GITHUB_ACTIONS !== 'true') return;
  const escaped = message.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
  console.log(`::error::${escaped}`);
}
