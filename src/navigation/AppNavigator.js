import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import TelaInicio from '../screens/HomeScreen';
import TelaMedicamentos from '../screens/MedicamentosScreen';
import TelaCalendario from '../screens/CalendarioScreen';
import TelaAnotacoes from '../screens/AnotacoesScreen';
import TelaConsultas from '../screens/ConsultasScreen';

const Tab = createBottomTabNavigator();

const icones = {
  Home: 'home',
  Medicamentos: 'medkit',
  Calendário: 'calendar',
  Anotações: 'create',
  Consultas: 'clipboard',
};

export default function NavegadorApp() {
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size }) => (
          <Ionicons name={icones[route.name]} size={size} color={color} />
        ),
        tabBarActiveTintColor: '#2196F3',
        tabBarInactiveTintColor: '#9E9E9E',
        tabBarStyle: {
          height: 56 + insets.bottom,
          paddingBottom: insets.bottom + 4,
          paddingTop: 4,
          backgroundColor: '#fff',
          borderTopWidth: 1,
          borderTopColor: '#E0E0E0',
          elevation: 0,
        },
        tabBarLabelStyle: { fontSize: 11 },
        tabBarItemStyle: { paddingHorizontal: 2 },
        headerStyle: { backgroundColor: '#2196F3' },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: 'bold' },
      })}
    >
      <Tab.Screen name="Home" component={TelaInicio} options={{ title: 'Início' }} />
      <Tab.Screen name="Medicamentos" component={TelaMedicamentos} />
      <Tab.Screen name="Calendário" component={TelaCalendario} />
      <Tab.Screen name="Anotações" component={TelaAnotacoes} />
      <Tab.Screen name="Consultas" component={TelaConsultas} />
    </Tab.Navigator>
  );
}
