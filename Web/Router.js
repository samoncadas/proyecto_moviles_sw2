import React, { useState, useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import AsyncStorage from '@react-native-async-storage/async-storage';

import LoginView from './views/LoginView';
import RegisterView from './views/RegisterView';
import SongListView from './views/SongListView';
import SongCreateView from './views/SongCreateView';
import SongEditView from './views/SongEditView';

const Stack = createStackNavigator();

export default function Router() {
  const [initialRoute, setInitialRoute] = useState(null);

  useEffect(() => {
    AsyncStorage.getItem('token').then((token) => {
      setInitialRoute(token ? 'SongList' : 'Login');
    });
  }, []);

  if (!initialRoute) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#5B4FE9' }}>
        <ActivityIndicator size="large" color="#fff" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName={initialRoute}
        screenOptions={{
          headerStyle: { backgroundColor: '#5B4FE9' },
          headerTintColor: '#FFFFFF',
          headerTitleStyle: { fontWeight: 'bold' },
          gestureEnabled: false,
        }}
      >
        <Stack.Screen
          name="Login"
          component={LoginView}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Register"
          component={RegisterView}
          options={{ title: 'Crear cuenta' }}
        />
        <Stack.Screen
          name="SongList"
          component={SongListView}
          options={{ title: 'ChordLyrics', headerLeft: () => null }}
        />
        <Stack.Screen
          name="SongCreate"
          component={SongCreateView}
          options={{ title: 'Nueva canción' }}
        />
        <Stack.Screen
          name="SongEdit"
          component={SongEditView}
          options={{ title: 'Editar canción' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
