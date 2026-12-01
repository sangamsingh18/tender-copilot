import { useSelector } from 'react-redux';
import { selectAuth, selectIsAdmin, selectProfile } from '../features/auth/authSlice.js';

export function useAuth() {
  const auth = useSelector(selectAuth);
  const profile = useSelector(selectProfile);
  const isAdmin = useSelector(selectIsAdmin);
  return { ...auth, profile, isAdmin };
}
