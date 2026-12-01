import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  // loading | authenticated | unauthenticated | unconfigured | error
  status: 'loading',
  profile: null,
  error: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    authLoading(state) {
      state.status = 'loading';
      state.error = null;
    },
    authSignedIn(state, action) {
      state.status = 'authenticated';
      state.profile = action.payload;
      state.error = null;
    },
    authSignedOut(state) {
      state.status = 'unauthenticated';
      state.profile = null;
      state.error = null;
    },
    authUnconfigured(state) {
      state.status = 'unconfigured';
      state.profile = null;
      state.error = null;
    },
    authFailed(state, action) {
      state.status = 'error';
      state.error = action.payload;
    },
  },
});

export const { authLoading, authSignedIn, authSignedOut, authUnconfigured, authFailed } =
  authSlice.actions;

export const selectAuth = (state) => state.auth;
export const selectProfile = (state) => state.auth.profile;
export const selectIsAdmin = (state) => state.auth.profile?.role === 'admin';

export default authSlice.reducer;
