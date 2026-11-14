import { Tabs } from 'expo-router/js-tabs';

import { MemberGate } from '@/features/gate';
import { color } from '@/theme';
import { FloatingTabBar } from '@/ui/TabBar';

/** Helper tabs. Each shows only what is assigned to, shared with or sent by this person. */
export default function HelperTabs() {
  return (
    <MemberGate>
      <Tabs tabBar={(props) => <FloatingTabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: color.paper } }}>
        <Tabs.Screen name="tasks" options={{ title: 'Tasks' }} />
        <Tabs.Screen name="my-claims" options={{ title: 'Claims' }} />
        <Tabs.Screen name="my-pantry" options={{ title: 'Pantry' }} />
        <Tabs.Screen name="my-kids" options={{ title: 'Kids' }} />
      </Tabs>
    </MemberGate>
  );
}
