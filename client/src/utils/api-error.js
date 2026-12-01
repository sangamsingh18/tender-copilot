export function apiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.response?.data?.error) return error.response.data.error;
  if (error?.code === 'ERR_NETWORK' || !error?.response) {
    return 'Cannot reach the API server. Make sure it is running on port 5000.';
  }
  return fallback;
}
