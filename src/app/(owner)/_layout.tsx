import { Tabs } from 'expo-router/js-tabs';

import { MemberGate } from '@/features/gate';
import { color } from '@/theme';
import { FloatingTabBar } from '@/ui/TabBar';

/**
 * Owner tabs. A tab exists only for a module that works; Expenses, Pantry and Kids are
 * added here as each one is delivered.
 */
export default function OwnerTabs() {
  return (
    <MemberGate ownerOnly>
      <Tabs tabBar={(props) => <FloatingTabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: color.paper } }}>
        <Tabs.Screen name="home" options={{ title: 'Home' }} />
        <Tabs.Screen name="chores" options={{ title: 'Chores' }} />
        <Tabs.Screen name="helpers" options={{ title: 'Helpers' }} />
      </Tabs>
    </MemberGate>
  );
}
