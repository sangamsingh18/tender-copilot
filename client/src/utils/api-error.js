export function apiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.response?.data?.error) return error.response.data.error;
  if (error?.code === 'ERR_NETWORK' || !error?.response) {
    return error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT'
      ? 'The request timed out. Please try again.'
      : 'Unable to reach BidQuiver. Check your connection and try again.';
  }
  return fallback;
}
