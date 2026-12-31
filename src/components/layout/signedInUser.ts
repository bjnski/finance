import { useHouseholdData } from '@/context/householdDataContext';

/** The person signed in, as the layout shows them. */
export interface SignedInUser {
  uid: string;
  /** Their name from sign-in, until their profile has one. */
  name: string;
  photoURL: string | null;
}

/** Their name as they set it on the Household screen (first name and surname), or else from sign-in. */
export function useDisplayName(user: SignedInUser): string {
  const { profiles } = useHouseholdData();
  return profiles.find((p) => p.id === user.uid)?.name || user.name;
}
