import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Tabs } from 'expo-router/js-tabs';

import { MemberGate } from '@/features/gate';
import { color, theme } from '@/theme';

const { fonts, type } = theme;

/**
 * Owner tabs. A tab exists only for a module that works; Expenses, Pantry and Kids are
 * added here as each one is delivered.
 */
export default function OwnerTabs() {
  return (
    <MemberGate ownerOnly>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: color.primaryInk,
          tabBarInactiveTintColor: color.inkMuted,
          tabBarStyle: { backgroundColor: color.paper, borderTopColor: color.line, borderTopWidth: 1, height: 68, paddingTop: 6, paddingBottom: 8 },
          tabBarLabelStyle: { fontFamily: fonts.utility, fontSize: type.utility.fontSize, letterSpacing: type.utility.letterSpacing, textTransform: 'uppercase' },
          sceneStyle: { backgroundColor: color.paper },
        }}>
        <Tabs.Screen
          name="home"
          options={{ title: 'Home', tabBarIcon: ({ color: tint, size }) => <MaterialCommunityIcons name="home-variant-outline" color={tint as string} size={size} /> }}
        />
        <Tabs.Screen
          name="chores"
          options={{ title: 'Chores', tabBarIcon: ({ color: tint, size }) => <MaterialCommunityIcons name="format-list-checks" color={tint as string} size={size} /> }}
        />
      </Tabs>
    </MemberGate>
  );
}
