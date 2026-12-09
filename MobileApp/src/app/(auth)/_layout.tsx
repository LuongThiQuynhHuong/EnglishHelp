import { Stack } from 'expo-router';

/** Opening the signed-out group (e.g. after sign-out) shows the sign-in screen first. */
export const unstable_settings = { anchor: 'login' };

/** Signed-out screens. Each draws its own frame (AuthScreenFrame), so no navigator header. */
export default function AuthLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
