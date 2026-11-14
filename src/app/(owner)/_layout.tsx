import { Tabs } from 'expo-router/js-tabs';

import { MemberGate } from '@/features/gate';
import { color } from '@/theme';
import { FloatingTabBar } from '@/ui/TabBar';

/** Owner tabs: one per module. Helpers and settings sit behind Home and the account button. */
export default function OwnerTabs() {
  return (
    <MemberGate ownerOnly>
      <Tabs tabBar={(props) => <FloatingTabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: color.paper } }}>
        <Tabs.Screen name="home" options={{ title: 'Home' }} />
        <Tabs.Screen name="chores" options={{ title: 'Chores' }} />
        <Tabs.Screen name="expenses" options={{ title: 'Expenses' }} />
        <Tabs.Screen name="pantry" options={{ title: 'Pantry' }} />
        <Tabs.Screen name="kids" options={{ title: 'Kids' }} />
      </Tabs>
    </MemberGate>
  );
}
